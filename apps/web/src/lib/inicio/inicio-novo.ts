/**
 * A leitura do Início novo (Fase 7A), sem desenho: a jornada do anúncio ao
 * cliente, o trecho de maior perda, os cartões com a linha do período, a
 * rosca de origem e o funil em barras. Todos os números vêm da camada única
 * (`overview.metricas`) e das séries que a API já manda; aqui só se arruma.
 */

import type { Metricas } from "@/lib/metricas";

export interface EstacaoDaJornada {
  chave: "investido" | "cliques" | "conversas" | "clientes";
  valor: number;
  rotulo: string;
  /** Dinheiro em centavos, para a tela escrever em reais. */
  dinheiro?: boolean;
}

export interface Jornada {
  estacoes: EstacaoDaJornada[];
  /** O trecho com mais gente ficando pelo caminho: entre a estação `de` e a seguinte. Null sem perda. */
  perda: { de: number; quantos: number } | null;
  /** As partículas de luz: cada uma vai até onde a proporção dos números manda. */
  particulas: { total: number; ateConversa: number; ateCliente: number };
}

const MAXIMO_DE_PARTICULAS = 24;

/** Cliques: os do anúncio quando a plataforma manda; senão, os cliques reais nos links. */
export function cliquesDaJornada(m: Metricas): {
  valor: number;
  rotulo: string;
} {
  if (m.cliquesNoAnuncio !== null && m.cliquesNoAnuncio > 0)
    return { valor: m.cliquesNoAnuncio, rotulo: "cliques no anúncio" };
  return { valor: m.cliquesNoLink, rotulo: "cliques reais" };
}

export function montaJornada(m: Metricas): Jornada {
  const cliques = cliquesDaJornada(m);
  const estacoes: EstacaoDaJornada[] = [
    {
      chave: "investido",
      valor: m.investidoCentavos,
      rotulo: "nos anúncios",
      dinheiro: true,
    },
    { chave: "cliques", valor: cliques.valor, rotulo: cliques.rotulo },
    {
      chave: "conversas",
      valor: m.conversasDeAnuncio,
      rotulo:
        m.conversasDeAnuncio === 1
          ? "conversa de anúncio"
          : "conversas de anúncio",
    },
    {
      chave: "clientes",
      valor: m.clientesDeAnuncio,
      rotulo: m.clientesDeAnuncio === 1 ? "cliente" : "clientes",
    },
  ];

  // A perda só se mede entre pessoas: do clique à conversa e da conversa ao cliente.
  let perda: Jornada["perda"] = null;
  for (let i = 1; i < estacoes.length - 1; i++) {
    const quantos = estacoes[i].valor - estacoes[i + 1].valor;
    if (quantos > 0 && (!perda || quantos > perda.quantos))
      perda = { de: i, quantos };
  }

  const base = Math.max(
    cliques.valor,
    m.conversasDeAnuncio,
    m.clientesDeAnuncio,
  );
  const total = Math.min(base, MAXIMO_DE_PARTICULAS);
  const proporcao = (n: number) =>
    base > 0 && n > 0 ? Math.max(1, Math.round((n / base) * total)) : 0;
  const ateConversa = Math.min(total, proporcao(m.conversasDeAnuncio));
  const ateCliente = Math.min(ateConversa, proporcao(m.clientesDeAnuncio));
  return { estacoes, perda, particulas: { total, ateConversa, ateCliente } };
}

// ---------------------------------------------------------------------------
// Cartões com linha
// ---------------------------------------------------------------------------

export type TomDaVariacao = "sobe" | "desce" | "neutro";

export interface CartaoComLinha {
  nome: string;
  valor: string;
  variacao: string;
  tom: TomDaVariacao;
  serie: number[];
}

const reais = (centavos: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(centavos / 100);
const inteiro = (n: number) => n.toLocaleString("pt-BR");

/** "+15", "−3", "0": a diferença para o período anterior, com o sinal de menos de verdade. */
export function diferenca(
  atual: number,
  anterior: number,
  formata: (n: number) => string = inteiro,
): string {
  const d = atual - anterior;
  if (d === 0) return formata(0);
  return `${d > 0 ? "+" : "−"}${formata(Math.abs(d))}`;
}

/** Subir é bom para contatos e clientes; para custo, cair é que é bom. */
export function tomDa(
  atual: number | null,
  anterior: number | null,
  cairEhBom = false,
): TomDaVariacao {
  if (atual === null || anterior === null || atual === anterior)
    return "neutro";
  return atual > anterior !== cairEhBom ? "sobe" : "desce";
}

/** O custo médio até cada dia: gasto acumulado sobre contatos acumulados. Zero enquanto não há contato. */
export function custoAcumulado(gasto: number[], contatos: number[]): number[] {
  let g = 0;
  let c = 0;
  return gasto.map((v, i) => {
    g += v;
    c += contatos[i] ?? 0;
    return c > 0 ? Math.round(g / c) : 0;
  });
}

export function montaCartoes(
  m: Metricas,
  anterior: Metricas | null,
  diario: { leads: number; won: number }[],
  gastoDiario: number[],
): CartaoComLinha[] {
  const contatos = diario.map((d) => d.leads);
  const custo = m.custoPorConversaCentavos;
  const custoAntes = anterior?.custoPorConversaCentavos ?? null;
  return [
    {
      nome: "Investido",
      valor: reais(m.investidoCentavos),
      variacao: anterior
        ? diferenca(m.investidoCentavos, anterior.investidoCentavos, (n) =>
            reais(n),
          ).replace(/^([+−])/, "$1 ")
        : "—",
      // Gastar mais não é bom nem ruim por si: depende do que voltou.
      tom: "neutro",
      serie: gastoDiario,
    },
    {
      nome: "Contatos no WhatsApp",
      valor: inteiro(m.conversas),
      variacao: anterior ? diferenca(m.conversas, anterior.conversas) : "—",
      tom: tomDa(m.conversas, anterior?.conversas ?? null),
      serie: contatos,
    },
    {
      nome: "Custo por conversa de anúncio",
      valor: custo === null ? "—" : reais(custo),
      variacao:
        custo !== null && custoAntes !== null
          ? diferenca(custo, custoAntes, (n) => reais(n)).replace(
              /^([+−])/,
              "$1 ",
            )
          : "—",
      tom: tomDa(custo, custoAntes, true),
      serie: custoAcumulado(gastoDiario, contatos),
    },
    {
      nome: "Clientes",
      valor: inteiro(m.clientes),
      variacao: anterior ? diferenca(m.clientes, anterior.clientes) : "—",
      tom: tomDa(m.clientes, anterior?.clientes ?? null),
      serie: diario.map((d) => d.won),
    },
  ];
}

// ---------------------------------------------------------------------------
// Rosca e funil
// ---------------------------------------------------------------------------

export interface FatiaDeOrigem {
  nome: string;
  valor: number;
}

/** As três origens maiores e o resto em "Outras". Sem contato, nada. */
export function fatiasDeOrigem(
  origens: { label: string; leads: number }[],
  quantas = 3,
): FatiaDeOrigem[] {
  const lista = origens
    .filter((o) => o.leads > 0)
    .sort((a, b) => b.leads - a.leads);
  const principais = lista
    .slice(0, quantas)
    .map((o) => ({ nome: o.label, valor: o.leads }));
  const resto = lista.slice(quantas).reduce((s, o) => s + o.leads, 0);
  return resto > 0
    ? [...principais, { nome: "Outras", valor: resto }]
    : principais;
}

export interface LinhaDoFunil {
  nome: string;
  valor: number;
  /** Parte da maior etapa, de 0 a 100, para a barra. */
  largura: number;
  /** Quantos por cento ficaram entre esta etapa e a próxima. Null na última e quando esta está vazia. */
  queda: number | null;
}

export function linhasDoFunil(
  etapas: { nome: string; valor: number }[],
): LinhaDoFunil[] {
  const maior = Math.max(1, ...etapas.map((e) => e.valor));
  return etapas.map((e, i) => {
    const prox = etapas[i + 1];
    const queda =
      prox && e.valor > 0
        ? Math.max(0, Math.round((1 - prox.valor / e.valor) * 100))
        : null;
    return {
      nome: e.nome,
      valor: e.valor,
      largura: Math.round((e.valor / maior) * 1000) / 10,
      queda,
    };
  });
}

/** O título da seção de números: "Últimos 30 dias em gráficos". */
export function tituloDosGraficos(
  rotuloDoPeriodo: string,
  hoje: boolean,
): string {
  return hoje ? "Hoje em gráficos" : `${rotuloDoPeriodo} em gráficos`;
}
