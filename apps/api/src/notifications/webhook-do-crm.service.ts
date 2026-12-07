import { HttpStatus, Injectable, Logger } from "@nestjs/common";
import { randomBytes } from "crypto";
import { PrismaService } from "../common/prisma/prisma.service";
import { EncryptionService } from "../common/encryption/encryption.service";
import { AppException } from "../common/exceptions/app-exception";
import { assinatura, ContatoParaOCrm, CorpoDoCrm, EVENTOS_DO_CRM, EventoDoCrm, eventoDoCrm, motivoParaRecusarUrl } from "./webhook-do-crm";
import type { NotificationEvent } from "./notification-event";

const ESPERA_DO_ENVIO_MS = 8_000;
const TENTATIVAS = 3;

export interface SituacaoDoWebhook {
  configurado: boolean;
  url: string | null;
  eventos: EventoDoCrm[];
  ativo: boolean;
  /** Só aparece logo depois de criar ou trocar: depois disso fica guardado cifrado. */
  segredo?: string;
  ultimoEnvioEm: string | null;
  ultimoStatus: number | null;
  ultimoErro: string | null;
}

/**
 * Leva ao CRM do cliente quem chegou e em que etapa está, no lugar de
 * Pluga, BotConversa e n8n. Um POST assinado por evento, com três tentativas.
 * Falhar aqui nunca atrapalha o resto: o erro fica guardado para a tela de
 * Conexões mostrar.
 */
@Injectable()
export class WebhookDoCrmService {
  private readonly logger = new Logger(WebhookDoCrmService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cifra: EncryptionService,
  ) {}

  async situacao(organizationId: string): Promise<SituacaoDoWebhook> {
    const webhook = await this.prisma.webhookDoCrm.findUnique({ where: { organizationId } });
    return {
      configurado: Boolean(webhook),
      url: webhook?.url ?? null,
      eventos: (webhook?.eventos as EventoDoCrm[] | undefined) ?? EVENTOS_DO_CRM,
      ativo: webhook?.ativo ?? false,
      ultimoEnvioEm: webhook?.ultimoEnvioEm?.toISOString() ?? null,
      ultimoStatus: webhook?.ultimoStatus ?? null,
      ultimoErro: webhook?.ultimoErro ?? null,
    };
  }

  async salva(organizationId: string, dados: { url: string; eventos?: string[]; ativo?: boolean; novoSegredo?: boolean }): Promise<SituacaoDoWebhook> {
    const url = dados.url.trim();
    const recusa = motivoParaRecusarUrl(url);
    if (recusa) throw new AppException("URL_RECUSADA", recusa, HttpStatus.BAD_REQUEST);
    const eventos = (dados.eventos ?? EVENTOS_DO_CRM).filter((e): e is EventoDoCrm => (EVENTOS_DO_CRM as string[]).includes(e));

    const atual = await this.prisma.webhookDoCrm.findUnique({ where: { organizationId } });
    const segredo = !atual || dados.novoSegredo ? `whsec_${randomBytes(24).toString("hex")}` : null;
    await this.prisma.webhookDoCrm.upsert({
      where: { organizationId },
      create: { organizationId, url, eventos, ativo: dados.ativo ?? true, segredoCifrado: this.cifra.encrypt(segredo!) },
      update: {
        url,
        eventos,
        ...(dados.ativo !== undefined ? { ativo: dados.ativo } : {}),
        ...(segredo ? { segredoCifrado: this.cifra.encrypt(segredo) } : {}),
      },
    });
    const situacao = await this.situacao(organizationId);
    return segredo ? { ...situacao, segredo } : situacao;
  }

  async remove(organizationId: string): Promise<void> {
    await this.prisma.webhookDoCrm.deleteMany({ where: { organizationId } });
  }

  /** Manda um contato de exemplo, para quem configura ver chegar do outro lado. */
  async testa(organizationId: string): Promise<SituacaoDoWebhook> {
    const webhook = await this.prisma.webhookDoCrm.findUnique({ where: { organizationId } });
    if (!webhook) throw new AppException("SEM_WEBHOOK", "Salve o endereço do CRM antes de testar.", HttpStatus.BAD_REQUEST);
    const contato: ContatoParaOCrm = {
      id: "teste",
      nome: "Contato de teste",
      telefone: "+5585999990000",
      email: null,
      etapa: "NEW",
      origem: "ANUNCIO",
      fonte: "Google",
      campanha: "Campanha de exemplo",
      anuncio: null,
      termo: "exemplo",
      primeiroContatoEm: new Date().toISOString(),
      ultimaMensagem: "Mensagem de teste enviada pelo painel Timeless.",
      linkNoPainel: null,
    };
    await this.envia(webhook.id, webhook.url, this.cifra.decrypt(webhook.segredoCifrado), { evento: "teste", enviadoEm: new Date().toISOString(), contato });
    return this.situacao(organizationId);
  }

  /** Chamado a cada aviso interno. Sem webhook, ou evento fora da lista, não faz nada. */
  async aoAviso(aviso: NotificationEvent): Promise<void> {
    const evento = eventoDoCrm(aviso.type, aviso.stage);
    if (!evento || !aviso.leadId) return;
    const webhook = await this.prisma.webhookDoCrm.findUnique({ where: { organizationId: aviso.organizationId } });
    if (!webhook?.ativo || !webhook.eventos.includes(evento)) return;

    const contato = await this.contato(aviso.organizationId, aviso.leadId, aviso.message ?? null);
    if (!contato) return;
    await this.envia(webhook.id, webhook.url, this.cifra.decrypt(webhook.segredoCifrado), { evento, enviadoEm: new Date().toISOString(), contato });
  }

  private async contato(organizationId: string, leadId: string, mensagem: string | null): Promise<ContatoParaOCrm | null> {
    const lead = await this.prisma.lead.findFirst({
      where: { id: leadId, organizationId },
      include: { attribution: { include: { trackingClick: true } } },
    });
    if (!lead) return null;
    const clique = lead.attribution?.trackingClick;
    const fonte = clique?.gclid ? "Google" : clique?.fbclid ? "Meta" : clique?.utmSource ?? (lead.origem === "ORGANICO_DIRETO" ? "Direto" : null);
    const painel = process.env.WEB_APP_URL ?? null;
    return {
      id: lead.id,
      nome: lead.name,
      telefone: lead.normalizedPhone.startsWith("+") ? lead.normalizedPhone : `+${lead.normalizedPhone}`,
      email: lead.email ?? null,
      etapa: lead.status,
      origem: lead.origem,
      fonte,
      campanha: clique?.utmCampaign?.replace(/^\[TMLS\]\s*/, "") ?? null,
      anuncio: clique?.utmContent ?? clique?.adId ?? null,
      termo: clique?.utmTerm ?? null,
      primeiroContatoEm: lead.firstContactAt.toISOString(),
      ultimaMensagem: mensagem,
      linkNoPainel: painel ? `${painel.replace(/\/$/, "")}/vendas/conversas?lead=${lead.id}` : null,
    };
  }

  private async envia(id: string, url: string, segredo: string, corpo: CorpoDoCrm): Promise<void> {
    const texto = JSON.stringify(corpo);
    let status: number | null = null;
    let erro: string | null = null;
    for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa++) {
      try {
        const resposta = await fetch(url, {
          method: "POST",
          redirect: "error",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "Timeless-Painel/1.0",
            "X-Timeless-Evento": corpo.evento,
            "X-Timeless-Assinatura": assinatura(segredo, texto),
          },
          body: texto,
          signal: AbortSignal.timeout(ESPERA_DO_ENVIO_MS),
        });
        status = resposta.status;
        erro = resposta.ok ? null : `O CRM respondeu ${resposta.status}.`;
        // 4xx não melhora repetindo.
        if (resposta.ok || (resposta.status >= 400 && resposta.status < 500)) break;
      } catch (falha) {
        erro = `Sem resposta do CRM: ${(falha as Error).message}`.slice(0, 300);
      }
      if (tentativa < TENTATIVAS) await new Promise((r) => setTimeout(r, tentativa * 2_000));
    }
    if (erro) this.logger.warn(JSON.stringify({ event: "webhook_do_crm_falhou", status, erro }));
    await this.prisma.webhookDoCrm
      .update({ where: { id }, data: { ultimoEnvioEm: new Date(), ultimoStatus: status, ultimoErro: erro } })
      .catch(() => undefined);
  }
}
