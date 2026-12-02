import { AdPlatform, OrigemDoContato, SaleStatus } from "@prisma/client";
import { noPeriodo } from "./periodo";

/**
 * A camada única de métricas (Fase 1).
 *
 * Toda tela do painel lê os números daqui. Cada métrica tem uma definição só,
 * escrita uma vez, e o glossário em docs/metricas.md repete essas mesmas
 * definições em português. Se uma tela precisa de um número que não está aqui,
 * ele entra aqui primeiro.
 *
 * É lógica pura sobre linhas já lidas do banco: dá para testar todos os casos
 * de borda (período vazio, contato sem origem, venda a confirmar) sem banco.
 */

/** Um contato (lead), só com o que as métricas leem. */
export interface ContatoParaMetricas {
  id: string;
  origem: OrigemDoContato;
  foraDasMetricas: boolean;
  firstContactAt: Date;
  meetingScheduledAt: Date | null;
  /** Veio por um clique num link rastreável nosso (pago ou não). */
  veioDeClique: boolean;
  /** De qual plataforma é o anúncio, quando a origem é anúncio e dá para saber. */
  plataformaDoAnuncio: AdPlatform | null;
}

export interface VendaParaMetricas {
  leadId: string | null;
  /** O contato da venda está fora das métricas: quem não é lead não vende. */
  leadForaDasMetricas: boolean;
  status: SaleStatus;
  amountCents: number | null;
  /** Quando a venda aconteceu; sem essa data, quando foi confirmada; sem as duas, quando foi registrada. */
  occurredAt: Date | null;
  confirmedAt: Date | null;
  createdAt: Date;
}

/** Um dia de gasto de uma campanha. */
export interface GastoParaMetricas {
  plataforma: AdPlatform;
  spendCents: number;
  /** Cliques que a plataforma contou no anúncio. Null quando o dia não trouxe o número. */
  cliques: number | null;
  /** Conversas que a Meta diz ter iniciado. Null quando não veio. */
  conversasIniciadas: number | null;
}

export interface CliqueParaMetricas {
  /** Robôs e prévias de link já ficam de fora antes de chegar aqui. */
  real: boolean;
}

export interface EntradaDasMetricas {
  limites: { inicio: Date; fim: Date };
  contatos: ContatoParaMetricas[];
  vendas: VendaParaMetricas[];
  /** Gasto já filtrado pelos dias do período. */
  gastos: GastoParaMetricas[];
  /** Cliques no link rastreável já filtrados pelo período. */
  cliquesNoLink: CliqueParaMetricas[];
  /** Só esta plataforma no investimento e no custo. Null = todas. */
  plataforma?: AdPlatform | null;
}

export interface Metricas {
  /** Cliques que a plataforma de anúncio contou. Null quando nenhum dia trouxe o número. */
  cliquesNoAnuncio: number | null;
  /** Cliques reais no link rastreável (sem robôs nem repetidos). */
  cliquesNoLink: number;
  /** Contatos do período que chegaram por um clique no link rastreável. */
  chegouAoWhatsApp: number;

  /** Contatos novos do período, sem os que estão fora das métricas. */
  conversas: number;
  /** Anúncio pago (Meta ou Google, inclusive pelo link com marca de anúncio). */
  conversasDeAnuncio: number;
  /** Link rastreável sem marca de anúncio (bio, e-mail, QR). */
  conversasDeLink: number;
  /** Anúncio + link: as conversas com origem comprovada. É o número principal. */
  conversasRastreadas: number;
  /** Escreveram direto, sem origem comprovada. Aparecem à parte. */
  conversasDiretas: number;
  /** Contatos do período marcados como "não é lead", contato antigo ou arquivado. */
  foraDasMetricas: number;

  /** Contatos do período que agendaram ou fecharam. */
  clientes: number;
  /** Clientes cuja conversa veio de anúncio. Base do custo por cliente. */
  clientesDeAnuncio: number;

  /** Vendas confirmadas com data no período. */
  vendasConfirmadas: number;
  receitaConfirmadaCentavos: number;
  /** Vendas que ainda esperam confirmação (com dúvida ou a confirmar), com a data da venda no período. */
  vendasAConfirmar: number;

  /** Gasto no período, na plataforma pedida ou em todas. */
  investidoCentavos: number;
  investidoPorPlataforma: Record<AdPlatform, number>;
  /** Investido ÷ conversas de anúncio. Null sem conversa de anúncio ou sem gasto. */
  custoPorConversaCentavos: number | null;
  /** Investido ÷ clientes de anúncio. Null sem cliente de anúncio ou sem gasto. */
  custoPorClienteCentavos: number | null;
  /** Conversas que a Meta diz ter iniciado, para comparar com as nossas. Null quando não veio. */
  conversasSegundoAMeta: number | null;
}

const PLATAFORMAS: AdPlatform[] = ["META", "GOOGLE"];

/** A data que conta para uma venda cair num período. */
export function dataDaVenda(venda: VendaParaMetricas): Date {
  return venda.occurredAt ?? venda.confirmedAt ?? venda.createdAt;
}

/** Divisão que devolve null em vez de infinito ou de um zero enganoso. */
export function porCada(totalCentavos: number, quantidade: number): number | null {
  if (quantidade <= 0 || totalCentavos <= 0) return null;
  return Math.round(totalCentavos / quantidade);
}

function somaOuNull(valores: (number | null)[]): number | null {
  const informados = valores.filter((v): v is number => v !== null);
  return informados.length ? informados.reduce((s, v) => s + v, 0) : null;
}

export function calculaMetricas(entrada: EntradaDasMetricas): Metricas {
  const { limites } = entrada;
  const plataforma = entrada.plataforma ?? null;

  const doPeriodo = entrada.contatos.filter((c) => noPeriodo(c.firstContactAt, limites));
  const contam = doPeriodo.filter((c) => !c.foraDasMetricas);
  const deAnuncio = contam.filter((c) => c.origem === "ANUNCIO");
  // Com uma plataforma escolhida, o custo divide o gasto dela só pelas
  // conversas que vieram dela.
  const daPlataforma = (c: ContatoParaMetricas) => !plataforma || c.plataformaDoAnuncio === plataforma;
  const deLink = contam.filter((c) => c.origem === "LINK_RASTREAVEL");

  const confirmadas = entrada.vendas.filter((v) => v.status === "CONFIRMED" && !v.leadForaDasMetricas);
  const idsComVenda = new Set(confirmadas.map((v) => v.leadId).filter((id): id is string => id !== null));
  const virouCliente = (c: ContatoParaMetricas) => c.meetingScheduledAt !== null || idsComVenda.has(c.id);
  const clientes = contam.filter(virouCliente);

  const vendasQueContam = entrada.vendas.filter((v) => !v.leadForaDasMetricas);
  const confirmadasNoPeriodo = vendasQueContam.filter((v) => v.status === "CONFIRMED" && noPeriodo(dataDaVenda(v), limites));
  const aConfirmar = vendasQueContam.filter(
    // A mesma data das confirmadas (a da venda), e não a do registro: a aba
    // Vendas conta assim, e uma venda de outubro lançada em novembro é de outubro.
    (v) => (v.status === "POSSIBLE" || v.status === "PROBABLE") && noPeriodo(dataDaVenda(v), limites),
  );

  const gastos = plataforma ? entrada.gastos.filter((g) => g.plataforma === plataforma) : entrada.gastos;
  const investidoPorPlataforma = Object.fromEntries(
    PLATAFORMAS.map((p) => [p, entrada.gastos.filter((g) => g.plataforma === p).reduce((s, g) => s + g.spendCents, 0)]),
  ) as Record<AdPlatform, number>;
  const investido = gastos.reduce((s, g) => s + g.spendCents, 0);

  return {
    cliquesNoAnuncio: somaOuNull(gastos.map((g) => g.cliques)),
    cliquesNoLink: entrada.cliquesNoLink.filter((c) => c.real).length,
    chegouAoWhatsApp: contam.filter((c) => c.veioDeClique).length,

    conversas: contam.length,
    conversasDeAnuncio: deAnuncio.length,
    conversasDeLink: deLink.length,
    conversasRastreadas: deAnuncio.length + deLink.length,
    conversasDiretas: contam.length - deAnuncio.length - deLink.length,
    foraDasMetricas: doPeriodo.length - contam.length,

    clientes: clientes.length,
    clientesDeAnuncio: clientes.filter((c) => c.origem === "ANUNCIO").length,

    vendasConfirmadas: confirmadasNoPeriodo.length,
    receitaConfirmadaCentavos: confirmadasNoPeriodo.reduce((s, v) => s + (v.amountCents ?? 0), 0),
    vendasAConfirmar: aConfirmar.length,

    investidoCentavos: investido,
    investidoPorPlataforma,
    custoPorConversaCentavos: porCada(investido, deAnuncio.filter(daPlataforma).length),
    custoPorClienteCentavos: porCada(investido, clientes.filter((c) => c.origem === "ANUNCIO" && daPlataforma(c)).length),
    conversasSegundoAMeta: somaOuNull(
      entrada.gastos.filter((g) => g.plataforma === "META").map((g) => g.conversasIniciadas),
    ),
  };
}

/**
 * De qual plataforma é o anúncio que trouxe o contato. A Meta marca a própria
 * mensagem; no link, o identificador de clique diz de onde veio, e a fonte da
 * UTM é o último recurso.
 */
export function plataformaDoClique(entrada: {
  anuncioDaMeta: boolean;
  clique: { gclid: string | null; fbclid: string | null; ctwaClid: string | null; utmSource: string | null } | null;
}): AdPlatform | null {
  if (entrada.anuncioDaMeta) return "META";
  const c = entrada.clique;
  if (!c) return null;
  if (c.gclid) return "GOOGLE";
  if (c.fbclid || c.ctwaClid) return "META";
  const fonte = c.utmSource?.trim().toLowerCase() ?? "";
  if (fonte.includes("google")) return "GOOGLE";
  if (["facebook", "instagram", "meta", "fb", "ig"].some((f) => fonte.includes(f))) return "META";
  return null;
}
