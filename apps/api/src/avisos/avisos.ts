import type { NotificationEvent } from "../notifications/notification-event";

/** Os avisos que cada pessoa escolhe receber. */
export const TIPOS_DE_AVISO = [
  "contato_novo",
  "esperando",
  "retorno",
  "reuniao",
  "venda_provavel",
  "venda",
  "whatsapp_caiu",
] as const;
export type TipoDeAviso = (typeof TIPOS_DE_AVISO)[number];

export const ESPERAS_EM_MINUTOS = [15, 30, 60] as const;

/** Sem resumo antes disso: a noite em que nada sai pelo WhatsApp, no fuso do cliente. */
export const SILENCIO = { inicio: 22, fim: 7 } as const;

/** Mais que isso em 10 minutos para a mesma pessoa vira um aviso só, com a lista. */
export const LIMITE_ANTES_DE_AGRUPAR = 5;
export const JANELA_DE_AGRUPAMENTO_MS = 10 * 60 * 1000;

/** Qual aviso um acontecimento do painel vira. `null`: nenhum. */
export function tipoDoAviso(evento: Pick<NotificationEvent, "type" | "stage" | "title">): TipoDeAviso | null {
  if (evento.type === "lead.created") return "contato_novo";
  if (evento.type === "lead.won") return "venda";
  if (evento.type === "lead.stage_changed" && evento.stage === "MEETING_SCHEDULED") return "reuniao";
  if (evento.type === "sistema.erro" && /whatsapp desconectado/i.test(evento.title)) return "whatsapp_caiu";
  return null;
}

/** A hora local (0 a 23) de um instante, no fuso do cliente. */
export function horaLocal(instante: Date, fuso: string): number {
  const hora = new Intl.DateTimeFormat("en-US", { timeZone: fuso, hour: "numeric", hourCycle: "h23" }).format(instante);
  return Number(hora) % 24;
}

export function emSilencio(instante: Date, fuso: string): boolean {
  const hora = horaLocal(instante, fuso);
  return hora >= SILENCIO.inicio || hora < SILENCIO.fim;
}

/**
 * Quando o silêncio acaba: o próximo instante com hora local igual a 7h. Anda
 * de hora em hora a partir da hora cheia, o que basta para fusos inteiros e
 * para os de meia hora, já que o resumo pode sair alguns minutos depois.
 */
export function fimDoSilencio(instante: Date, fuso: string): Date {
  const candidato = new Date(instante);
  candidato.setUTCMinutes(0, 0, 0);
  for (let i = 0; i < 26; i++) {
    candidato.setUTCHours(candidato.getUTCHours() + 1);
    if (horaLocal(candidato, fuso) === SILENCIO.fim) return candidato;
  }
  return new Date(instante.getTime() + 9 * 60 * 60 * 1000);
}

/** Os dados do contato que entram no texto do aviso. */
export interface ContatoDoAviso {
  nome: string | null;
  telefone: string;
  fonte: string | null;
  campanha: string | null;
  anuncio: string | null;
  termo: string | null;
  linkNoPainel: string | null;
}

export function telefoneLegivel(telefone: string): string {
  const d = telefone.replace(/\D/g, "");
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) {
    const ddd = d.slice(2, 4);
    const numero = d.slice(4);
    return `(${ddd}) ${numero.slice(0, numero.length - 4)}-${numero.slice(-4)}`;
  }
  return `+${d}`;
}

export function deOndeVeio(contato: ContatoDoAviso): string | null {
  if (contato.campanha && contato.fonte) return `${contato.fonte}, campanha ${contato.campanha}`;
  if (contato.campanha) return `campanha ${contato.campanha}`;
  if (contato.fonte === "Direto") return "veio direto, sem anúncio";
  if (contato.fonte) return contato.fonte;
  return null;
}

const TITULOS: Record<TipoDeAviso, string> = {
  contato_novo: "novo contato",
  esperando: "contato esperando resposta",
  retorno: "hora de retomar o contato",
  reuniao: "reunião marcada",
  venda_provavel: "a IA viu uma venda para confirmar",
  venda: "venda confirmada",
  whatsapp_caiu: "o WhatsApp desconectou",
};

/**
 * O texto do aviso, igual no e-mail e no WhatsApp: curto, sem emoji, com o
 * que é preciso para agir sem abrir o painel, e o link para abrir.
 */
export function textoDoAviso(entrada: {
  tipo: TipoDeAviso;
  cliente: string;
  contato?: ContatoDoAviso | null;
  minutosEsperando?: number;
  ultimaMensagem?: string | null;
  linkDoPainel?: string | null;
  /** No lembrete de retorno: o que a equipe combinou fazer. */
  proximaAcao?: string | null;
}): { assunto: string; texto: string } {
  const { tipo, cliente, contato } = entrada;
  const titulo = TITULOS[tipo];
  if (tipo === "whatsapp_caiu" || !contato) {
    const texto =
      tipo === "whatsapp_caiu"
        ? `Timeless | ${cliente}: o WhatsApp desconectou e as conversas novas não estão chegando ao painel. Abra Ajustes > Conexões e leia o QR Code de novo.` +
          (entrada.linkDoPainel ? `\n${entrada.linkDoPainel}/ajustes/conexoes` : "")
        : `Timeless | ${cliente}: ${titulo}.`;
    return { assunto: `${cliente}: ${titulo}`, texto };
  }

  const nome = contato.nome?.trim() || "Sem nome";
  const linhas = [`Timeless | ${cliente}: ${titulo}`, `${nome}, ${telefoneLegivel(contato.telefone)}`];
  const origem = deOndeVeio(contato);
  if (origem) linhas.push(`De onde veio: ${origem}${contato.termo ? `, pesquisou "${contato.termo}"` : ""}`);
  if (tipo === "esperando" && entrada.minutosEsperando)
    linhas.push(`Sem resposta há ${entrada.minutosEsperando} minutos`);
  if (tipo === "retorno" && entrada.proximaAcao) linhas.push(`Combinado: ${entrada.proximaAcao.trim().slice(0, 160)}`);
  if (entrada.ultimaMensagem)
    linhas.push(`Mensagem: "${entrada.ultimaMensagem.replace(/\s+/g, " ").trim().slice(0, 160)}"`);
  if (contato.linkNoPainel) linhas.push(`Abrir: ${contato.linkNoPainel}`);
  return { assunto: `${cliente}: ${titulo}, ${nome}`, texto: linhas.join("\n") };
}

/** Vários avisos pendentes para a mesma pessoa viram um só. */
export function textoDoResumo(cliente: string, textos: string[]): { assunto: string; texto: string } {
  if (textos.length === 1) return { assunto: `${cliente}: aviso`, texto: textos[0] };
  const corpo = textos.map((t) => t.replace(/^Timeless \| [^:]+: /, "- ")).join("\n\n");
  return {
    assunto: `${cliente}: ${textos.length} avisos`,
    texto: `Timeless | ${cliente}: ${textos.length} avisos desde a última mensagem\n\n${corpo}`,
  };
}

/** Dígitos com DDI. Número brasileiro sem DDI ganha o 55. `null` se não parece telefone. */
export function whatsappValido(valor: string | null | undefined): string | null {
  const d = (valor ?? "").replace(/\D/g, "");
  if (!d) return null;
  const comDdi = d.length === 10 || d.length === 11 ? `55${d}` : d;
  return comDdi.length >= 12 && comDdi.length <= 15 ? comDdi : null;
}

export function emailValido(valor: string | null | undefined): string | null {
  const e = (valor ?? "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? e : null;
}
