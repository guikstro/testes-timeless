import { HttpStatus, Injectable, OnModuleDestroy } from "@nestjs/common";
import { WhatsAppConnectionStatus } from "@prisma/client";
import type Redis from "ioredis";
import { randomBytes } from "node:crypto";
import { PrismaService } from "../../common/prisma/prisma.service";
import { AppException } from "../../common/exceptions/app-exception";
import { criaConexaoRedis } from "../../common/queue/redis-connection";
import { hashToken } from "../../common/utils/hash-token";
import { enderecoDaAplicacao } from "../../common/configuracao/ambiente";
import { AuditoriaService } from "../../auditoria/auditoria.service";
import { WhatsAppConnectionsService } from "./whatsapp-connections.service";

const VALIDADE_EM_SEGUNDOS = 24 * 60 * 60;
/** Depois de conectar, o link só confirma que conectou, por tempo de a página mostrar. */
const CONFIRMACAO_EM_SEGUNDOS = 10 * 60;
const JA_CONECTADO = "conectado:";

export interface LinkGerado {
  url: string;
  expiraEm: Date;
}

/** O que a página pública recebe: o mínimo para o cliente saber o que está conectando. */
export interface SituacaoPeloLink {
  organizacao: string;
  status: WhatsAppConnectionStatus;
  qrCodeBase64: string | null;
}

/**
 * Só dígitos, com o 55 do Brasil quando a pessoa digitou só DDD + número.
 * Devolve null quando não parece um número de WhatsApp.
 */
export function normalizaTelefone(telefone: string): string | null {
  let digitos = (telefone ?? "").replace(/\D/g, "");
  if (digitos.length === 10 || digitos.length === 11) digitos = `55${digitos}`;
  return digitos.length >= 12 && digitos.length <= 15 ? digitos : null;
}

const chaveDoLink = (hash: string) => `whatsapp-link:${hash}`;
const chaveDaOrganizacao = (organizationId: string) => `whatsapp-link-org:${organizationId}`;

/**
 * Link temporário para o cliente conectar o WhatsApp sem login.
 *
 * - O token é aleatório e só o hash dele é guardado. Quem lê o Redis não
 *   consegue remontar o link.
 * - Um link ativo por organização: gerar outro invalida o anterior.
 * - Vale 24 h e é de uso único: quando a conexão abre, com a página aberta
 *   ou não, passa a só dizer "conectado" e nunca mais inicia um QR.
 * - A organização sai do Redis, nunca da URL. Não há como apontar o link para
 *   outro cliente.
 */
@Injectable()
export class LinkDeConexaoService implements OnModuleDestroy {
  private readonly redis: Redis = criaConexaoRedis(LinkDeConexaoService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly conexoes: WhatsAppConnectionsService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit().catch(() => undefined);
  }

  async gera(organizationId: string): Promise<LinkGerado> {
    const token = randomBytes(32).toString("base64url");
    const hash = hashToken(token);
    const anterior = await this.redis.get(chaveDaOrganizacao(organizationId));

    const transacao = this.redis.multi();
    if (anterior) transacao.del(chaveDoLink(anterior));
    transacao.set(chaveDoLink(hash), organizationId, "EX", VALIDADE_EM_SEGUNDOS);
    transacao.set(chaveDaOrganizacao(organizationId), hash, "EX", VALIDADE_EM_SEGUNDOS);
    await transacao.exec();

    return {
      url: `${enderecoDaAplicacao()}/conectar-whatsapp/${token}`,
      expiraEm: new Date(Date.now() + VALIDADE_EM_SEGUNDOS * 1000),
    };
  }

  /** Quando o link ativo da organização vence, ou null se não há link. */
  async expiracao(organizationId: string): Promise<Date | null> {
    const segundos = await this.redis.ttl(chaveDaOrganizacao(organizationId));
    return segundos > 0 ? new Date(Date.now() + segundos * 1000) : null;
  }

  async encerra(organizationId: string): Promise<void> {
    const hash = await this.redis.get(chaveDaOrganizacao(organizationId));
    const chaves = [chaveDaOrganizacao(organizationId), ...(hash ? [chaveDoLink(hash)] : [])];
    await this.redis.del(...chaves);
  }

  /**
   * A conexão abriu: o link deixa de iniciar QR na hora, mesmo que ninguém
   * esteja com a página aberta. Fica uns minutos respondendo "conectado" para
   * quem ainda está olhando a página.
   */
  async marcaConectado(organizationId: string): Promise<void> {
    const hash = await this.redis.get(chaveDaOrganizacao(organizationId));
    if (!hash) return;
    const transacao = this.redis.multi();
    transacao.del(chaveDaOrganizacao(organizationId));
    transacao.set(chaveDoLink(hash), `${JA_CONECTADO}${organizationId}`, "EX", CONFIRMACAO_EM_SEGUNDOS);
    await transacao.exec();
  }

  /**
   * O que a página pública mostra. Na primeira visita inicia o QR; nas
   * seguintes só consulta. Organização já conectada não é tocada: reiniciar o
   * QR ali derrubaria o status de uma conexão ativa.
   */
  async situacao(token: string): Promise<SituacaoPeloLink> {
    const valor = await this.organizacaoDoLink(token);
    const jaConectado = valor?.startsWith(JA_CONECTADO) ?? false;
    const organizationId = jaConectado ? valor!.slice(JA_CONECTADO.length) : valor;
    const organizacao = organizationId
      ? await this.prisma.organization.findFirst({ where: { id: organizationId, deletedAt: null }, select: { name: true } })
      : null;
    if (!organizationId || !organizacao) {
      throw new AppException("LINK_INVALIDO", "Este link é inválido ou já venceu. Peça um novo.", HttpStatus.NOT_FOUND);
    }

    if (jaConectado) return { organizacao: organizacao.name, status: "CONNECTED", qrCodeBase64: null };

    const atual = await this.conexoes.getCurrent(organizationId);
    if (atual?.status === "CONNECTED") {
      await this.encerra(organizationId);
      return { organizacao: organizacao.name, status: "CONNECTED", qrCodeBase64: null };
    }

    const qr = atual?.provider === "EVOLUTION" && atual.status === "PENDING_QR"
      ? await this.conexoes.getQrCode(organizationId)
      : await this.iniciaPeloLink(organizationId);

    if (qr.status === "CONNECTED") await this.encerra(organizationId);
    return { organizacao: organizacao.name, status: qr.status, qrCodeBase64: qr.qrCodeBase64 };
  }

  /**
   * Código de 8 letras para conectar pelo número de telefone (Dispositivos
   * conectados › Conectar com número de telefone). Mesmas travas da página:
   * link válido e organização ainda não conectada.
   */
  async codigoPeloLink(token: string, telefone: string): Promise<{ codigo: string }> {
    const valor = await this.organizacaoDoLink(token);
    if (!valor || valor.startsWith(JA_CONECTADO)) {
      throw new AppException("LINK_INVALIDO", "Este link é inválido ou já foi usado. Peça um novo.", HttpStatus.NOT_FOUND);
    }
    const organizationId = valor;
    const organizacao = await this.prisma.organization.findFirst({ where: { id: organizationId, deletedAt: null }, select: { id: true } });
    if (!organizacao) {
      throw new AppException("LINK_INVALIDO", "Este link é inválido ou já venceu. Peça um novo.", HttpStatus.NOT_FOUND);
    }

    const digitos = normalizaTelefone(telefone);
    if (!digitos) {
      throw new AppException(
        "TELEFONE_INVALIDO",
        "Confira o número: DDD e número do WhatsApp, por exemplo (85) 99999-9999.",
        HttpStatus.BAD_REQUEST,
      );
    }

    const atual = await this.conexoes.getCurrent(organizationId);
    if (atual?.status === "CONNECTED") {
      await this.encerra(organizationId);
      throw new AppException("JA_CONECTADO", "Este WhatsApp já está conectado.", HttpStatus.CONFLICT);
    }
    if (!(atual?.provider === "EVOLUTION" && atual.status === "PENDING_QR")) await this.iniciaPeloLink(organizationId);

    const codigo = await this.conexoes.codigoDeParear(organizationId, digitos);
    await this.auditoria.registra(
      { organizationId, userId: null },
      {
        acao: "INTEGRATION_CONNECTED",
        entidade: "WhatsAppConnection",
        entidadeId: organizationId,
        depois: { integracao: "WhatsApp", forma: "link externo, código pelo número", status: "aguardando código" },
      },
    );
    return { codigo };
  }

  private async organizacaoDoLink(token: string): Promise<string | null> {
    if (!token || token.length > 128) return null;
    return this.redis.get(chaveDoLink(hashToken(token)));
  }

  private async iniciaPeloLink(organizationId: string) {
    const qr = await this.conexoes.connectViaQrCode(organizationId);
    await this.auditoria.registra(
      { organizationId, userId: null },
      {
        acao: "INTEGRATION_CONNECTED",
        entidade: "WhatsAppConnection",
        entidadeId: organizationId,
        depois: { integracao: "WhatsApp", forma: "link externo", status: "aguardando leitura" },
      },
    );
    return qr;
  }
}
