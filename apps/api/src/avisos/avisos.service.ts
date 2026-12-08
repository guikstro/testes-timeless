import {
  HttpStatus,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
  Optional,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { SELECAO_DE_EXPEDIENTE } from "../common/expediente-da-organizacao";
import { EXPEDIENTE_PADRAO, momentoDoRetorno } from "../leads/retorno";
import { AppException } from "../common/exceptions/app-exception";
import { ProvedorDeEmail } from "../common/email/provedor-de-email";
import { PrismaService } from "../common/prisma/prisma.service";
import { MotorWhatsApp } from "../integrations/whatsapp/motor-whatsapp";
import type { NotificationEvent } from "../notifications/notification-event";
import { NotificationsService } from "../notifications/notifications.service";
import { WebhookDoCrmService } from "../notifications/webhook-do-crm.service";
import {
  ContatoDoAviso,
  ESPERAS_EM_MINUTOS,
  JANELA_DE_AGRUPAMENTO_MS,
  LIMITE_ANTES_DE_AGRUPAR,
  TIPOS_DE_AVISO,
  TipoDeAviso,
  emSilencio,
  emailValido,
  fimDoSilencio,
  textoDoAviso,
  textoDoResumo,
  tipoDoAviso,
  whatsappValido,
} from "./avisos";

export const MAX_DESTINATARIOS = 5;
const TIQUE_MS = 60 * 1000;
const MAX_TENTATIVAS = 3;
type Canal = "EMAIL" | "WHATSAPP";

const NAO_LIBERADO = "WhatsApp dos avisos não liberado pela Timeless para este cliente";
const NAO_LIBERADO_PARA_O_CLIENTE =
  "O WhatsApp dos avisos ainda não foi liberado pela Timeless para esta conta. Os avisos saem por e-mail.";

export interface DestinatarioInformado {
  nome: string;
  email?: string | null;
  whatsapp?: string | null;
  eventos: string[];
  esperaMinutos?: number;
  ativo?: boolean;
}

/**
 * Os avisos fora do painel: e-mail e WhatsApp para quem o cliente escolheu.
 *
 * Tudo passa pela tabela `avisos_enviados`: a chave única impede o mesmo
 * aviso duas vezes, o que cai no silêncio da noite ou passa do limite de
 * agrupamento espera ali como PENDENTE, e o tique de cada minuto entrega o
 * que venceu, juntando numa mensagem só o que for para a mesma pessoa.
 *
 * O WhatsApp sai do número da Timeless: a conexão da organização escolhida
 * no Admin. Nenhuma conexão de cliente é usada.
 */
@Injectable()
export class AvisosService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(AvisosService.name);
  private relogio: NodeJS.Timeout | null = null;
  private rodando = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificacoes: NotificationsService,
    private readonly crm: WebhookDoCrmService,
    private readonly motor: MotorWhatsApp,
    @Optional() private readonly email?: ProvedorDeEmail,
  ) {}

  onApplicationBootstrap(): void {
    this.notificacoes.aoNotificar((evento) => this.aoEvento(evento));
    if (process.env.NODE_ENV === "test" || process.env.AVISOS_DESLIGADOS === "1") return;
    this.relogio = setInterval(() => void this.tique(), TIQUE_MS);
    this.relogio.unref?.();
  }

  onApplicationShutdown(): void {
    if (this.relogio) clearInterval(this.relogio);
  }

  // ---------------------------------------------------------------- entrada

  async aoEvento(evento: NotificationEvent): Promise<void> {
    const tipo = tipoDoAviso(evento);
    if (!tipo) return;
    await this.agenda({
      organizationId: evento.organizationId,
      tipo,
      leadId: evento.leadId ?? null,
      ultimaMensagem: evento.message ?? null,
      // A queda do WhatsApp não tem contato: o instante separa uma queda da outra.
      unico: evento.leadId ?? evento.timestamp.slice(0, 16),
    });
  }

  /** A IA viu uma venda na conversa: quem pediu fica sabendo para confirmar. */
  async vendaProvavel(organizationId: string, leadId: string): Promise<void> {
    await this.agenda({ organizationId, tipo: "venda_provavel", leadId, ultimaMensagem: null, unico: leadId });
  }

  private async agenda(entrada: {
    organizationId: string;
    tipo: TipoDeAviso;
    leadId: string | null;
    ultimaMensagem: string | null;
    unico: string;
    minutosEsperando?: number;
    soDestinatarioId?: string;
    proximaAcao?: string | null;
  }): Promise<void> {
    const destinatarios = await this.prisma.destinatarioDeAviso.findMany({
      where: {
        organizationId: entrada.organizationId,
        ativo: true,
        eventos: { has: entrada.tipo },
        ...(entrada.soDestinatarioId ? { id: entrada.soDestinatarioId } : {}),
      },
    });
    if (!destinatarios.length) return;

    const organizacao = await this.prisma.organization.findUnique({
      where: { id: entrada.organizationId },
      select: { name: true, timezone: true, avisosWhatsappLiberado: true },
    });
    if (!organizacao) return;
    const contato = entrada.leadId
      ? await this.contato(entrada.organizationId, entrada.leadId, entrada.ultimaMensagem)
      : null;
    if (entrada.leadId && !contato) return;

    const { assunto, texto } = textoDoAviso({
      tipo: entrada.tipo,
      cliente: organizacao.name,
      contato,
      minutosEsperando: entrada.minutosEsperando,
      proximaAcao: entrada.proximaAcao,
      ultimaMensagem: entrada.tipo === "contato_novo" || entrada.tipo === "esperando" ? entrada.ultimaMensagem : null,
      linkDoPainel: this.painel(),
    });

    const agora = new Date();
    for (const destinatario of destinatarios) {
      const canais: [Canal, string | null][] = [
        ["EMAIL", destinatario.email],
        ["WHATSAPP", destinatario.whatsapp],
      ];
      for (const [canal, endereco] of canais) {
        if (!endereco) continue;
        // Sem a liberação da Timeless, o WhatsApp fica de fora; o e-mail segue.
        if (canal === "WHATSAPP" && !organizacao.avisosWhatsappLiberado) continue;
        let enviarEm = agora;
        if (canal === "WHATSAPP" && emSilencio(agora, organizacao.timezone))
          enviarEm = fimDoSilencio(agora, organizacao.timezone);
        if (enviarEm === agora && entrada.tipo === "contato_novo") {
          const recentes = await this.prisma.avisoEnviado.count({
            where: {
              destinatarioId: destinatario.id,
              canal,
              tipo: "contato_novo",
              createdAt: { gte: new Date(agora.getTime() - JANELA_DE_AGRUPAMENTO_MS) },
            },
          });
          // Uma enxurrada de contatos vira um resumo daqui a pouco, e não dez mensagens.
          if (recentes >= LIMITE_ANTES_DE_AGRUPAR) enviarEm = new Date(agora.getTime() + JANELA_DE_AGRUPAMENTO_MS);
        }

        try {
          const aviso = await this.prisma.avisoEnviado.create({
            data: {
              organizationId: entrada.organizationId,
              destinatarioId: destinatario.id,
              canal,
              tipo: entrada.tipo,
              leadId: entrada.leadId,
              chave: `${entrada.tipo}:${entrada.unico}:${destinatario.id}:${canal}`,
              situacao: "PENDENTE",
              texto,
              assunto,
              enviarEm,
            },
          });
          if (enviarEm <= agora) await this.entrega([aviso.id]);
        } catch (erro) {
          // Chave repetida: esse aviso já foi dado.
          if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === "P2002") continue;
          throw erro;
        }
      }
    }
  }

  // ---------------------------------------------------------------- tique

  /** A cada minuto: entrega o que venceu e confere quem está esperando resposta. */
  async tique(): Promise<void> {
    if (this.rodando) return;
    this.rodando = true;
    try {
      await this.entregaVencidos();
      await this.confereEspera();
      await this.confereRetornos();
    } catch (erro) {
      this.logger.warn(JSON.stringify({ event: "avisos_tique_falhou", error: String(erro).slice(0, 200) }));
    } finally {
      this.rodando = false;
    }
  }

  private async entregaVencidos(): Promise<void> {
    const vencidos = await this.prisma.avisoEnviado.findMany({
      where: { situacao: "PENDENTE", enviarEm: { lte: new Date() } },
      orderBy: { createdAt: "asc" },
      take: 300,
      select: { id: true, destinatarioId: true, canal: true },
    });
    const grupos = new Map<string, string[]>();
    for (const aviso of vencidos) {
      const chave = `${aviso.destinatarioId}:${aviso.canal}`;
      grupos.set(chave, [...(grupos.get(chave) ?? []), aviso.id]);
    }
    for (const ids of grupos.values()) await this.entrega(ids);
  }

  /**
   * Contatos cuja última mensagem é deles e passou da espera escolhida. Um
   * aviso por mensagem esperando: se a pessoa escrever de novo depois de
   * respondida, avisa outra vez.
   */
  private async confereEspera(): Promise<void> {
    const destinatarios = await this.prisma.destinatarioDeAviso.findMany({
      where: { ativo: true, eventos: { has: "esperando" } },
      select: { id: true, organizationId: true, esperaMinutos: true },
    });
    const porOrganizacao = new Map<string, { id: string; esperaMinutos: number }[]>();
    for (const d of destinatarios)
      porOrganizacao.set(d.organizationId, [...(porOrganizacao.get(d.organizationId) ?? []), d]);

    for (const [organizationId, lista] of porOrganizacao) {
      const menorEspera = Math.min(...lista.map((d) => d.esperaMinutos));
      const esperando = await this.prisma.$queryRaw<
        { lead_id: string; message_id: string; timestamp: Date; text: string | null }[]
      >(Prisma.sql`
        SELECT * FROM (
          SELECT DISTINCT ON (c.id) c.lead_id, m.id AS message_id, m.timestamp, m.text, m.direction
          FROM conversations c
          JOIN leads l ON l.id = c.lead_id
          JOIN messages m ON m.conversation_id = c.id
          WHERE c.organization_id = ${organizationId}
            AND l.fora_das_metricas = false
            AND l.disqualified_at IS NULL
            AND c.last_message_at >= NOW() - INTERVAL '6 hours'
          ORDER BY c.id, m.timestamp DESC
        ) ultimas
        WHERE ultimas.direction = 'INBOUND'
          AND ultimas.timestamp <= NOW() - (${menorEspera} * INTERVAL '1 minute')
      `);
      for (const linha of esperando) {
        const minutos = Math.floor((Date.now() - linha.timestamp.getTime()) / 60_000);
        for (const destinatario of lista) {
          if (minutos < destinatario.esperaMinutos) continue;
          await this.agenda({
            organizationId,
            tipo: "esperando",
            leadId: linha.lead_id,
            ultimaMensagem: linha.text,
            unico: linha.message_id,
            minutosEsperando: minutos,
            soDestinatarioId: destinatario.id,
          });
        }
      }
    }
  }

  /**
   * Lembretes de retomar o contato que venceram nas últimas 24 horas. A chave
   * leva o horário marcado: remarcar para outro dia avisa de novo, e o mesmo
   * lembrete nunca sai duas vezes.
   */
  private async confereRetornos(): Promise<void> {
    const destinatarios = await this.prisma.destinatarioDeAviso.findMany({
      where: { ativo: true, eventos: { has: "retorno" } },
      select: { organizationId: true },
      distinct: ["organizationId"],
    });
    const agora = new Date();
    for (const { organizationId } of destinatarios) {
      const organizacao = await this.prisma.organization.findUnique({
        where: { id: organizationId },
        select: SELECAO_DE_EXPEDIENTE,
      });
      if (!organizacao) continue;
      const expediente = organizacao.expedienteAtivo
        ? { dias: organizacao.expedienteDias, inicioMinutos: organizacao.expedienteInicio, fuso: organizacao.timezone }
        : { ...EXPEDIENTE_PADRAO, fuso: organizacao.timezone };
      const leads = await this.prisma.lead.findMany({
        where: {
          organizationId,
          foraDasMetricas: false,
          disqualifiedAt: null,
          // Folga de dois dias para trás: a próxima ação só com o dia vence no
          // começo do expediente, horas depois da meia-noite em que é guardada.
          proximaAcaoEm: { gte: new Date(agora.getTime() - 2 * 24 * 3600_000), lte: agora },
        },
        select: { id: true, proximaAcao: true, proximaAcaoEm: true },
        take: 200,
      });
      for (const lead of leads) {
        const vence = momentoDoRetorno(lead.proximaAcaoEm!, expediente);
        if (vence > agora || agora.getTime() - vence.getTime() > 24 * 3600_000) continue;
        await this.agenda({
          organizationId,
          tipo: "retorno",
          leadId: lead.id,
          ultimaMensagem: null,
          unico: `${lead.id}:${lead.proximaAcaoEm!.toISOString()}`,
          proximaAcao: lead.proximaAcao,
        });
      }
    }
  }

  // ---------------------------------------------------------------- entrega

  /** Entrega um ou mais avisos da mesma pessoa e canal, juntos numa mensagem quando são vários. */
  private async entrega(ids: string[]): Promise<void> {
    const avisos = await this.prisma.avisoEnviado.findMany({
      where: { id: { in: ids }, situacao: "PENDENTE" },
      orderBy: { createdAt: "asc" },
      include: { destinatario: true, organization: { select: { name: true, avisosWhatsappLiberado: true } } },
    });
    if (!avisos.length) return;
    const primeiro = avisos[0];
    const destinatario = primeiro.destinatario;
    const canal = primeiro.canal as Canal;
    const endereco = canal === "EMAIL" ? destinatario?.email : destinatario?.whatsapp;
    const mensagem =
      avisos.length === 1
        ? { assunto: primeiro.assunto ?? primeiro.organization.name, texto: primeiro.texto }
        : textoDoResumo(
            primeiro.organization.name,
            avisos.map((a) => a.texto),
          );

    try {
      if (!destinatario?.ativo || !endereco) throw new Error("destinatário removido ou sem endereço");
      if (canal === "WHATSAPP" && !primeiro.organization.avisosWhatsappLiberado) throw new Error(NAO_LIBERADO);
      await this.envia(canal, endereco, mensagem.assunto, mensagem.texto);
      await this.prisma.avisoEnviado.updateMany({
        where: { id: { in: avisos.map((a) => a.id) } },
        data: { situacao: "ENVIADO", enviadoEm: new Date(), erro: null, tentativas: { increment: 1 } },
      });
    } catch (erro) {
      const motivo = String(erro instanceof Error ? erro.message : erro).slice(0, 240);
      for (const aviso of avisos) {
        const desiste = aviso.tentativas + 1 >= MAX_TENTATIVAS || !destinatario?.ativo || motivo === NAO_LIBERADO;
        await this.prisma.avisoEnviado.update({
          where: { id: aviso.id },
          data: {
            situacao: desiste ? "FALHOU" : "PENDENTE",
            erro: motivo,
            tentativas: { increment: 1 },
            enviarEm: new Date(Date.now() + 5 * 60 * 1000),
          },
        });
      }
      this.logger.warn(JSON.stringify({ event: "aviso_nao_entregue", canal, error: motivo }));
    }
  }

  private async envia(canal: Canal, endereco: string, assunto: string, texto: string): Promise<void> {
    if (canal === "EMAIL") {
      if (!this.email) throw new Error("envio de e-mail não configurado");
      await this.email.enviar({ para: endereco, assunto, texto });
      return;
    }
    const instancia = await this.instanciaDosAvisos();
    if (!instancia) throw new Error("o número de avisos da Timeless não está conectado");
    await this.motor.enviaTexto(instancia, endereco, texto);
  }

  /** A conexão de WhatsApp que envia os avisos: a da organização escolhida no Admin. */
  private async instanciaDosAvisos(): Promise<string | null> {
    const configuracao = await this.prisma.configuracaoDaPlataforma.findUnique({ where: { id: 1 } });
    if (!configuracao?.avisosOrganizationId) return null;
    const conexao = await this.prisma.whatsAppConnection.findUnique({
      where: { organizationId: configuracao.avisosOrganizationId },
      select: { instanceName: true, status: true, provider: true },
    });
    if (!conexao?.instanceName || conexao.provider !== "EVOLUTION" || conexao.status !== "CONNECTED") return null;
    return conexao.instanceName;
  }

  private async contato(
    organizationId: string,
    leadId: string,
    mensagem: string | null,
  ): Promise<ContatoDoAviso | null> {
    const contato = await this.crm.contato(organizationId, leadId, mensagem);
    return contato
      ? {
          nome: contato.nome,
          telefone: contato.telefone,
          fonte: contato.fonte,
          campanha: contato.campanha,
          anuncio: contato.anuncio,
          termo: contato.termo,
          linkNoPainel: contato.linkNoPainel,
        }
      : null;
  }

  private painel(): string | null {
    const url = (process.env.WEB_APP_URL ?? "").split(",")[0].trim().replace(/\/$/, "");
    return url || null;
  }

  // ---------------------------------------------------------------- tela do cliente

  async situacao(organizationId: string) {
    const [destinatarios, historico, instancia, organizacao] = await Promise.all([
      this.prisma.destinatarioDeAviso.findMany({ where: { organizationId }, orderBy: { createdAt: "asc" } }),
      this.prisma.avisoEnviado.findMany({
        where: { organizationId },
        orderBy: { createdAt: "desc" },
        take: 30,
        select: {
          id: true,
          canal: true,
          tipo: true,
          situacao: true,
          erro: true,
          createdAt: true,
          enviadoEm: true,
          enviarEm: true,
          destinatario: { select: { nome: true } },
        },
      }),
      this.instanciaDosAvisos(),
      this.prisma.organization.findUnique({ where: { id: organizationId }, select: { avisosWhatsappLiberado: true } }),
    ]);
    return {
      destinatarios,
      historico,
      whatsappPronto: Boolean(instancia),
      whatsappLiberado: Boolean(organizacao?.avisosWhatsappLiberado),
      emailPronto: (process.env.EMAIL_TRANSPORTE ?? "").trim().toLowerCase() === "smtp",
      limite: MAX_DESTINATARIOS,
    };
  }

  /** Troca a lista inteira de quem recebe. Valida tudo antes de gravar. */
  async salva(organizationId: string, lista: DestinatarioInformado[]) {
    if (lista.length > MAX_DESTINATARIOS) {
      throw new AppException(
        "VALIDATION_ERROR",
        `No máximo ${MAX_DESTINATARIOS} pessoas recebem avisos.`,
        HttpStatus.BAD_REQUEST,
      );
    }
    const limpos = lista.map((item, i) => {
      const nome = item.nome?.trim().slice(0, 80);
      const email = item.email?.trim() ? emailValido(item.email) : null;
      const whatsapp = item.whatsapp?.trim() ? whatsappValido(item.whatsapp) : null;
      if (!nome) throw new AppException("VALIDATION_ERROR", `Falta o nome da pessoa ${i + 1}.`, HttpStatus.BAD_REQUEST);
      if (item.email?.trim() && !email)
        throw new AppException("VALIDATION_ERROR", `O e-mail de ${nome} não parece válido.`, HttpStatus.BAD_REQUEST);
      if (item.whatsapp?.trim() && !whatsapp)
        throw new AppException("VALIDATION_ERROR", `O WhatsApp de ${nome} não parece válido.`, HttpStatus.BAD_REQUEST);
      if (!email && !whatsapp)
        throw new AppException("VALIDATION_ERROR", `${nome} precisa de e-mail ou WhatsApp.`, HttpStatus.BAD_REQUEST);
      const eventos = [...new Set(item.eventos)].filter((e): e is TipoDeAviso =>
        (TIPOS_DE_AVISO as readonly string[]).includes(e),
      );
      const esperaMinutos = (ESPERAS_EM_MINUTOS as readonly number[]).includes(item.esperaMinutos ?? 30)
        ? (item.esperaMinutos ?? 30)
        : 30;
      return { nome, email, whatsapp, eventos, esperaMinutos, ativo: item.ativo ?? true };
    });

    // Sem liberação, ninguém ganha um WhatsApp novo; os já cadastrados ficam, parados.
    const organizacao = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { avisosWhatsappLiberado: true },
    });
    if (!organizacao?.avisosWhatsappLiberado) {
      const atuais = new Set(
        (await this.prisma.destinatarioDeAviso.findMany({ where: { organizationId }, select: { whatsapp: true } }))
          .map((d) => d.whatsapp)
          .filter(Boolean),
      );
      if (limpos.some((d) => d.whatsapp && !atuais.has(d.whatsapp))) {
        throw new AppException("FORBIDDEN", NAO_LIBERADO_PARA_O_CLIENTE, HttpStatus.FORBIDDEN);
      }
    }

    await this.prisma.$transaction([
      this.prisma.destinatarioDeAviso.deleteMany({ where: { organizationId } }),
      ...limpos.map((d) => this.prisma.destinatarioDeAviso.create({ data: { organizationId, ...d } })),
    ]);
    return this.situacao(organizationId);
  }

  /** Um aviso de exemplo, na hora, para a pessoa conferir que chega. Ignora o silêncio da noite. */
  async testa(organizationId: string, destinatarioId: string) {
    const destinatario = await this.prisma.destinatarioDeAviso.findFirst({
      where: { id: destinatarioId, organizationId },
    });
    if (!destinatario) throw new AppException("NOT_FOUND", "Pessoa não encontrada.", HttpStatus.NOT_FOUND);
    const organizacao = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { name: true, avisosWhatsappLiberado: true },
    });
    const texto =
      `Timeless | ${organizacao.name}: aviso de teste para ${destinatario.nome}.\n` +
      "É assim que os avisos de contato novo, espera, reunião e venda vão chegar.";
    const resultado: { canal: Canal; ok: boolean; erro?: string }[] = [];
    for (const [canal, endereco] of [
      ["EMAIL", destinatario.email],
      ["WHATSAPP", destinatario.whatsapp],
    ] as [Canal, string | null][]) {
      if (!endereco) continue;
      if (canal === "WHATSAPP" && !organizacao.avisosWhatsappLiberado) {
        resultado.push({ canal, ok: false, erro: NAO_LIBERADO });
        continue;
      }
      try {
        await this.envia(canal, endereco, `${organizacao.name}: aviso de teste`, texto);
        resultado.push({ canal, ok: true });
      } catch (erro) {
        resultado.push({ canal, ok: false, erro: String(erro instanceof Error ? erro.message : erro).slice(0, 200) });
      }
      await this.prisma.avisoEnviado.create({
        data: {
          organizationId,
          destinatarioId,
          canal,
          tipo: "teste",
          chave: `teste:${destinatarioId}:${canal}:${Date.now()}`,
          situacao: resultado[resultado.length - 1].ok ? "ENVIADO" : "FALHOU",
          erro: resultado[resultado.length - 1].erro ?? null,
          texto,
          enviadoEm: resultado[resultado.length - 1].ok ? new Date() : null,
        },
      });
    }
    return resultado;
  }

  // ---------------------------------------------------------------- Admin

  async numeroDosAvisos() {
    const configuracao = await this.prisma.configuracaoDaPlataforma.findUnique({ where: { id: 1 } });
    const organizacao = configuracao?.avisosOrganizationId
      ? await this.prisma.organization.findUnique({
          where: { id: configuracao.avisosOrganizationId },
          select: {
            id: true,
            name: true,
            whatsappConnection: { select: { status: true, displayPhoneNumber: true, provider: true } },
          },
        })
      : null;
    const [conectado, clientes] = await Promise.all([
      this.instanciaDosAvisos(),
      this.prisma.organization.findMany({
        where: { deletedAt: null, demonstracao: false },
        orderBy: { name: "asc" },
        select: { id: true, name: true, avisosWhatsappLiberado: true },
      }),
    ]);
    return {
      organizacao,
      conectado: Boolean(conectado),
      clientes: clientes.map((c) => ({ id: c.id, nome: c.name, liberado: c.avisosWhatsappLiberado })),
    };
  }

  async defineNumeroDosAvisos(organizationId: string | null) {
    if (organizationId) {
      const existe = await this.prisma.organization.findUnique({ where: { id: organizationId }, select: { id: true } });
      if (!existe) throw new AppException("NOT_FOUND", "Organização não encontrada.", HttpStatus.NOT_FOUND);
    }
    await this.prisma.configuracaoDaPlataforma.upsert({
      where: { id: 1 },
      create: { id: 1, avisosOrganizationId: organizationId },
      update: { avisosOrganizationId: organizationId },
    });
    return this.numeroDosAvisos();
  }

  /** Libera ou bloqueia os avisos por WhatsApp de um cliente. */
  async liberaWhatsapp(organizationId: string, liberado: boolean) {
    const existe = await this.prisma.organization.findUnique({ where: { id: organizationId }, select: { id: true } });
    if (!existe) throw new AppException("NOT_FOUND", "Organização não encontrada.", HttpStatus.NOT_FOUND);
    await this.prisma.organization.update({
      where: { id: organizationId },
      data: { avisosWhatsappLiberado: liberado },
    });
    if (!liberado) {
      // O que estava na fila por WhatsApp não sai mais.
      await this.prisma.avisoEnviado.updateMany({
        where: { organizationId, canal: "WHATSAPP", situacao: "PENDENTE" },
        data: { situacao: "FALHOU", erro: NAO_LIBERADO },
      });
    }
    return this.numeroDosAvisos();
  }

  async testaNumeroDosAvisos(telefone: string) {
    const digitos = whatsappValido(telefone);
    if (!digitos) throw new AppException("VALIDATION_ERROR", "Número inválido.", HttpStatus.BAD_REQUEST);
    await this.envia("WHATSAPP", digitos, "teste", "Timeless: teste do número de avisos.");
    return { ok: true };
  }
}
