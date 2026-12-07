import { HttpStatus, Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown, Optional } from "@nestjs/common";
import { LeadStatus, Prisma } from "@prisma/client";
import { PrismaService } from "../common/prisma/prisma.service";
import { AppException } from "../common/exceptions/app-exception";
import { IaIndisponivel, IaService } from "../ia/ia.service";
import { SalesService } from "../sales/sales.service";
import { ConversionEventsService } from "../integrations/meta/conversion-events.service";
import { NotificationsService } from "../notifications/notifications.service";
import { MidiasDaConversaService } from "../integrations/whatsapp/midias-da-conversa.service";
import { AvisosService } from "../avisos/avisos.service";
import { ANUNCIO_POR_ESTAGIO } from "../notifications/notification-event";
import {
  ConversaParaLer,
  ESQUEMA_DA_LEITURA_DAS_CONVERSAS,
  instrucaoDaLeitura,
  LeituraDaIa,
  leiturasValidas,
  MensagemParaLer,
  proximaEtapa,
  textoDaConversa,
  transcricoesValidas,
} from "./leitura";
import type { Part } from "@google/genai";

/** Conversas por pedido ao Gemini: uma chamada lê várias, para a cota grátis render. */
const POR_PEDIDO = 8;
/** Áudios ouvidos por pedido: o anexo vai junto da leitura, e áudio demais estoura o tempo do pedido. */
const AUDIOS_POR_PEDIDO = 6;
/** Áudio mais longo que isso fica para ouvir no WhatsApp. */
const MAX_SEGUNDOS_DO_AUDIO = 240;
/** Só conversas com atividade recente entram na leitura automática. */
const JANELA_DA_AGENDA_DIAS = 7;

export interface ResultadoDaLeitura {
  lidas: number;
  movidas: number;
  vendas: number;
  /** Quando a IA não respondeu: o motivo, para a tela dizer. */
  indisponivel?: string;
}

/**
 * A IA lendo as conversas: resume, diz o próximo passo, move o card para a
 * frente no Kanban e aponta a venda para alguém confirmar.
 *
 * Três portas: ao abrir uma conversa (uma só), no botão "Ler agora" do Kanban
 * (as pendentes) e sozinha, a cada intervalo, com as que tiveram mensagem
 * nova. Só lê de novo uma conversa que mudou depois da última leitura.
 */
@Injectable()
export class LeituraDasConversasService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(LeituraDasConversasService.name);
  private relogio: NodeJS.Timeout | null = null;
  private rodando = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ia: IaService,
    private readonly sales: SalesService,
    private readonly conversoes: ConversionEventsService,
    private readonly avisos: NotificationsService,
    @Optional() private readonly midias?: MidiasDaConversaService,
    @Optional() private readonly avisosDeFora?: AvisosService,
  ) {}

  onApplicationBootstrap(): void {
    const minutos = Number(process.env.IA_LEITURA_A_CADA_MIN ?? 20);
    if (process.env.NODE_ENV === "test" || !Number.isFinite(minutos) || minutos <= 0) return;
    this.relogio = setInterval(() => void this.rodaAgenda(), minutos * 60_000);
    this.relogio.unref?.();
  }

  onApplicationShutdown(): void {
    if (this.relogio) clearInterval(this.relogio);
  }

  /** Um contato, ao abrir a conversa. Devolve a leitura guardada (nova ou não). */
  async leUma(organizationId: string, leadId: string) {
    const lead = await this.prisma.lead.findFirst({ where: { id: leadId, organizationId }, select: { id: true } });
    if (!lead) throw new AppException("NOT_FOUND", "Contato não encontrado.", HttpStatus.NOT_FOUND);
    const pendentes = await this.pendentes(organizationId, { leadIds: [leadId] });
    let indisponivel: string | undefined;
    if (pendentes.length) {
      const resultado = await this.le(organizationId, pendentes);
      indisponivel = resultado.indisponivel;
    }
    const leitura = await this.prisma.leituraDaConversa.findUnique({ where: { leadId } });
    return { leitura, indisponivel: indisponivel ?? null };
  }

  /** O botão "Ler agora": as conversas que mudaram desde a última leitura. */
  async leAsPendentes(organizationId: string, limite = POR_PEDIDO * 2): Promise<ResultadoDaLeitura> {
    const pendentes = await this.pendentes(organizationId, { limite });
    if (!pendentes.length) return { lidas: 0, movidas: 0, vendas: 0 };
    const total: ResultadoDaLeitura = { lidas: 0, movidas: 0, vendas: 0 };
    for (let i = 0; i < pendentes.length; i += POR_PEDIDO) {
      const parte = await this.le(organizationId, pendentes.slice(i, i + POR_PEDIDO));
      total.lidas += parte.lidas;
      total.movidas += parte.movidas;
      total.vendas += parte.vendas;
      if (parte.indisponivel) {
        total.indisponivel = parte.indisponivel;
        break;
      }
    }
    return total;
  }

  async quantasPendentes(organizationId: string): Promise<number> {
    return (await this.pendentes(organizationId, { limite: 200, soIds: true })).length;
  }

  private async rodaAgenda(): Promise<void> {
    if (this.rodando || !this.ia.configurada) return;
    this.rodando = true;
    try {
      const organizacoes = await this.prisma.organization.findMany({ where: { iaLigada: true, deletedAt: null }, select: { id: true } });
      for (const { id } of organizacoes) {
        const desde = new Date(Date.now() - JANELA_DA_AGENDA_DIAS * 86_400_000);
        const pendentes = await this.pendentes(id, { limite: POR_PEDIDO, desde });
        if (!pendentes.length) continue;
        const resultado = await this.le(id, pendentes);
        if (resultado.indisponivel === "pausada") break;
      }
    } catch (erro) {
      this.logger.warn(JSON.stringify({ event: "leitura_agenda_falhou", erro: (erro as Error).message }));
    } finally {
      this.rodando = false;
    }
  }

  /**
   * Conversas cuja mensagem mais nova é posterior à última leitura. Fora das
   * métricas fica de fora: não é contato de venda.
   */
  private async pendentes(
    organizationId: string,
    opcoes: { leadIds?: string[]; limite?: number; desde?: Date; soIds?: boolean },
  ): Promise<ConversaParaLer[]> {
    const linhas = await this.prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
      SELECT l.id
      FROM leads l
      JOIN conversations c ON c.lead_id = l.id
      LEFT JOIN leituras_da_conversa lc ON lc.lead_id = l.id
      WHERE l.organization_id = ${organizationId}
        AND l.fora_das_metricas = false
        AND l.disqualified_at IS NULL
        ${opcoes.leadIds ? Prisma.sql`AND l.id IN (${Prisma.join(opcoes.leadIds)})` : Prisma.empty}
        ${opcoes.desde ? Prisma.sql`AND c.last_message_at >= ${opcoes.desde}` : Prisma.empty}
      GROUP BY l.id, lc.lida_ate
      HAVING lc.lida_ate IS NULL OR MAX(c.last_message_at) > lc.lida_ate
      ORDER BY MAX(c.last_message_at) DESC
      LIMIT ${opcoes.limite ?? POR_PEDIDO}
    `);
    if (!linhas.length) return [];
    if (opcoes.soIds) return linhas.map((l) => ({ id: l.id, nome: null, etapa: "NEW", mensagens: [] }));

    const leads = await this.prisma.lead.findMany({
      where: { id: { in: linhas.map((l) => l.id) } },
      select: {
        id: true,
        name: true,
        status: true,
        conversations: {
          select: {
            messages: {
              orderBy: { timestamp: "desc" },
              take: 30,
              select: { id: true, direction: true, text: true, timestamp: true, midiaNome: true, midiaTipo: true, midiaSegundos: true, transcricao: true },
            },
          },
        },
      },
    });
    return leads
      .map((lead) => ({
        id: lead.id,
        nome: lead.name,
        etapa: lead.status,
        mensagens: lead.conversations
          .flatMap((c) => c.messages)
          .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
          .map((m) => ({
            id: m.id,
            direcao: m.direction,
            texto: m.text,
            em: m.timestamp,
            transcricao: m.transcricao,
            audioPendente: Boolean(m.midiaNome) && !m.transcricao && (m.midiaSegundos ?? 0) <= MAX_SEGUNDOS_DO_AUDIO,
            midia: m.midiaNome ? { nome: m.midiaNome, tipo: m.midiaTipo ?? "audio/ogg" } : null,
          })),
      }))
      .filter((c) => c.mensagens.length > 0);
  }

  private async le(organizationId: string, conversas: ConversaParaLer[]): Promise<ResultadoDaLeitura> {
    const perfil = await this.prisma.perfilDoNegocio.findUnique({
      where: { organizationId },
      select: { tipoDeNegocio: true, oferta: true },
    });
    const negocio = [perfil?.tipoDeNegocio, perfil?.oferta].filter(Boolean).join(", ") || null;

    const audios = await this.audiosParaOuvir(conversas);
    const partes: Part[] = [{ text: conversas.map(textoDaConversa).join("\n\n") }];
    for (const audio of audios) {
      partes.push({ text: `Áudio audio=${audio.id}:` }, { inlineData: { mimeType: audio.tipo, data: audio.base64 } });
    }

    let texto: string;
    try {
      const resposta = await this.ia.gera(organizationId, "kanban", {
        sistema: instrucaoDaLeitura(negocio),
        conteudos: [{ role: "user", parts: partes }],
        esquema: ESQUEMA_DA_LEITURA_DAS_CONVERSAS,
        maxTokens: 220 * conversas.length + 200 + 350 * audios.length,
        temperatura: 0.1,
      });
      texto = resposta.texto;
    } catch (erro) {
      if (erro instanceof IaIndisponivel) return { lidas: 0, movidas: 0, vendas: 0, indisponivel: erro.motivo };
      throw erro;
    }

    await this.guardaTranscricoes(texto, audios);
    const porId = new Map(conversas.map((c) => [c.id, c]));
    const leituras = leiturasValidas(texto, new Set(porId.keys()));
    const resultado: ResultadoDaLeitura = { lidas: 0, movidas: 0, vendas: 0 };
    for (const leitura of leituras) {
      const conversa = porId.get(leitura.id)!;
      try {
        const efeito = await this.aplica(organizationId, conversa, leitura);
        resultado.lidas += 1;
        if (efeito.moveu) resultado.movidas += 1;
        if (efeito.venda) resultado.vendas += 1;
      } catch (erro) {
        this.logger.warn(JSON.stringify({ event: "leitura_nao_aplicada", leadId: leitura.id, erro: (erro as Error).message }));
      }
    }
    return resultado;
  }

  /**
   * Os áudios ainda sem transcrição, os mais novos primeiro, até o limite por
   * pedido: vão no mesmo pedido da leitura, sem gastar cota a mais.
   */
  private async audiosParaOuvir(conversas: ConversaParaLer[]): Promise<{ id: string; tipo: string; base64: string }[]> {
    if (!this.midias) return [];
    const candidatos = conversas
      .flatMap((c) => c.mensagens as (MensagemParaLer & { midia?: { nome: string; tipo: string } | null })[])
      .filter((m) => m.audioPendente && m.id && m.midia)
      .sort((a, b) => b.em.getTime() - a.em.getTime())
      .slice(0, AUDIOS_POR_PEDIDO);
    const lidos = await Promise.all(
      candidatos.map(async (m) => {
        const arquivo = await this.midias!.ler(m.midia!.nome).catch(() => null);
        return arquivo ? { id: m.id!, tipo: m.midia!.tipo, base64: arquivo.bytes.toString("base64") } : null;
      }),
    );
    return lidos.filter((a): a is { id: string; tipo: string; base64: string } => a !== null);
  }

  private async guardaTranscricoes(texto: string, audios: { id: string }[]): Promise<void> {
    if (!audios.length) return;
    for (const { audio, texto: dito } of transcricoesValidas(texto, new Set(audios.map((a) => a.id)))) {
      await this.prisma.message.update({ where: { id: audio }, data: { transcricao: dito || "(sem fala)" } }).catch(() => undefined);
    }
  }

  private async aplica(organizationId: string, conversa: ConversaParaLer, leitura: LeituraDaIa): Promise<{ moveu: boolean; venda: boolean }> {
    const lidaAte = conversa.mensagens[conversa.mensagens.length - 1].em;
    const dados = {
      resumo: leitura.resumo,
      proximoPasso: leitura.proximoPasso,
      alerta: leitura.alerta,
      temperatura: leitura.temperatura,
      etapa: leitura.etapa,
      vendaProvavel: leitura.vendaProvavel,
      valorCentavos: leitura.valorCentavos,
      lidaAte,
    };
    await this.prisma.leituraDaConversa.upsert({
      where: { leadId: conversa.id },
      create: { organizationId, leadId: conversa.id, ...dados },
      update: dados,
    });

    const lead = await this.prisma.lead.findUniqueOrThrow({
      where: { id: conversa.id },
      select: { id: true, name: true, rawPhone: true, status: true, qualifiedAt: true, emAtendimentoAt: true, disqualifiedAt: true },
    });
    const destino = proximaEtapa(lead.status, leitura);
    const moveu = destino ? await this.move(organizationId, lead, destino, leitura) : false;
    const venda = leitura.vendaProvavel ? await this.apontaVenda(organizationId, conversa.id, lidaAte, leitura) : false;
    return { moveu, venda };
  }

  private async move(
    organizationId: string,
    lead: { id: string; name: string | null; rawPhone: string; status: LeadStatus; qualifiedAt: Date | null; emAtendimentoAt: Date | null },
    destino: LeadStatus,
    leitura: LeituraDaIa,
  ): Promise<boolean> {
    const agora = new Date();
    const data: Prisma.LeadUpdateInput = { status: destino };
    const qualificaAgora = (destino === "QUALIFIED" || destino === "MEETING_SCHEDULED") && !lead.qualifiedAt;
    if (destino === "IN_PROGRESS") data.emAtendimentoAt = lead.emAtendimentoAt ?? agora;
    if (qualificaAgora) data.qualifiedAt = agora;
    if (destino === "MEETING_SCHEDULED") data.meetingScheduledAt = agora;

    // A condição no `where` evita mover de novo quem alguém já moveu nesse meio tempo.
    const { count } = await this.prisma.lead.updateMany({ where: { id: lead.id, status: lead.status }, data: data as Prisma.LeadUpdateManyMutationInput });
    if (!count) return false;

    const metadata = { classifierType: "IA", certeza: leitura.certeza, resumo: leitura.resumo };
    const eventos: Prisma.LeadEventCreateManyInput[] = [];
    if (destino === "IN_PROGRESS") eventos.push({ organizationId, leadId: lead.id, type: "ATTENDANCE_STARTED", occurredAt: agora, metadata });
    if (qualificaAgora) eventos.push({ organizationId, leadId: lead.id, type: "QUALIFIED", occurredAt: agora, metadata });
    if (destino === "MEETING_SCHEDULED") eventos.push({ organizationId, leadId: lead.id, type: "MEETING_SCHEDULED", occurredAt: agora, metadata });
    for (const evento of eventos) await this.prisma.leadEvent.create({ data: evento });

    if (qualificaAgora) await this.conversoes.recordQualifiedLead(organizationId, lead.id, agora);
    if (destino === "QUALIFIED" || destino === "MEETING_SCHEDULED") {
      const anuncio = ANUNCIO_POR_ESTAGIO[destino];
      const nome = lead.name ?? lead.rawPhone;
      await this.avisos.notificar({
        organizationId,
        leadId: lead.id,
        leadName: nome,
        phone: lead.rawPhone,
        stage: destino,
        type: anuncio.tipo,
        title: `${anuncio.titulo}: ${nome}`,
        body: `Pela leitura da IA. ${leitura.resumo}`,
      });
    }
    return true;
  }

  /** A venda que a IA viu entra como "a confirmar". Nunca confirma sozinha. */
  private async apontaVenda(organizationId: string, leadId: string, lidaAte: Date, leitura: LeituraDaIa): Promise<boolean> {
    const existente = await this.prisma.sale.findFirst({
      where: { organizationId, leadId, deletedAt: null, status: { in: ["POSSIBLE", "PROBABLE", "CONFIRMED"] } },
      select: { id: true },
    });
    if (existente) return false;
    const organizacao = await this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { currency: true } });
    await this.sales.record({
      organizationId,
      leadId,
      eventKey: `ia:${leadId}:${lidaAte.toISOString()}`,
      source: "CONVERSATION",
      type: "SALE_INTENT",
      status: "PROBABLE",
      valueCents: leitura.valorCentavos ?? undefined,
      currency: organizacao.currency,
      confidence: leitura.certeza,
      occurredAt: lidaAte,
      payload: { reason: `Leitura da IA: ${leitura.resumo}`, ia: true },
    });
    void this.avisosDeFora?.vendaProvavel(organizationId, leadId).catch(() => undefined);
    return true;
  }
}
