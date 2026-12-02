import { reais } from "@/lib/campanhas/resultado";
import { contagem } from "@/lib/plural";

/**
 * "O que fazer" no Início: até três avisos. Os de regra vêm primeiro, porque
 * são fatos conferidos; a leitura da IA (Fase 5) completa as vagas que
 * sobram. Cada um diz o fato e, quando há, leva aonde se resolve.
 *
 * As regras foram aprovadas em 02/12/2026:
 * - campanha que gastou mais de R$ 150 sem nenhuma conversa no período;
 * - contato esperando resposta há mais de 24 horas;
 * - verba que acaba em menos de 5 dias no ritmo atual.
 */
export interface Recomendacao {
  chave: string;
  texto: string;
  acao: { rotulo: string; href: string } | null;
  /** Escrita pela IA, e não por uma das regras. */
  daIa?: boolean;
}

/** As ações que a IA pode escolher, com o endereço definido aqui e não por ela. */
export type AcaoDaIa = "conversas" | "campanhas" | "verba" | "links" | "relatorio" | "nenhuma";

const DESTINO_DA_IA: Record<AcaoDaIa, Recomendacao["acao"]> = {
  conversas: { rotulo: "Responder", href: "/vendas/conversas" },
  campanhas: { rotulo: "Ver campanhas", href: "/anuncios" },
  verba: { rotulo: "Ver verba", href: "/anuncios/verba" },
  links: { rotulo: "Ver links", href: "/anuncios/links" },
  relatorio: { rotulo: "Abrir relatório", href: "/relatorio" },
  nenhuma: null,
};

/** A regra que já cobre o assunto de cada ação da IA, para não repetir aviso. */
const REGRA_DO_ASSUNTO: Partial<Record<AcaoDaIa, string>> = { conversas: "espera", campanhas: "campanha", verba: "verba" };

/** Regras primeiro; a IA preenche até três, sem repetir assunto de regra. */
export function juntaComIa(regras: Recomendacao[], daIa: { texto: string; acao: AcaoDaIa }[]): Recomendacao[] {
  const assuntos = new Set(regras.map((r) => r.chave));
  const extras = daIa
    .filter((i) => {
      const regra = REGRA_DO_ASSUNTO[i.acao];
      return !regra || !assuntos.has(regra);
    })
    .map((i, n) => ({ chave: `ia-${n}`, texto: i.texto, acao: DESTINO_DA_IA[i.acao] ?? null, daIa: true }));
  return [...regras, ...extras].slice(0, 3);
}

export interface EntradaDoQueFazer {
  campanhas: { nome: string; gastoCentavos: number; conversas: number }[];
  /** Quantos esperam resposta há mais de 24 horas. */
  esperandoMaisDeUmDia: number;
  /** Dias até a verba acabar no ritmo atual; null sem projeção. */
  diasDeVerba: number | null;
}

export const GASTO_SEM_CONVERSA_CENTAVOS = 15_000;
export const DIAS_DE_VERBA_PARA_AVISAR = 5;

export function oQueFazer(e: EntradaDoQueFazer): Recomendacao[] {
  const lista: Recomendacao[] = [];

  if (e.esperandoMaisDeUmDia > 0) {
    lista.push({
      chave: "espera",
      texto: `${contagem(e.esperandoMaisDeUmDia, "contato espera", "contatos esperam")} resposta há mais de 24 horas.`,
      acao: { rotulo: "Responder", href: "/vendas/conversas" },
    });
  }

  const semConversa = e.campanhas
    .filter((c) => c.gastoCentavos > GASTO_SEM_CONVERSA_CENTAVOS && c.conversas === 0)
    .sort((a, b) => b.gastoCentavos - a.gastoCentavos);
  if (semConversa.length > 0) {
    const pior = semConversa[0];
    const outras = semConversa.length - 1;
    lista.push({
      chave: "campanha",
      texto:
        `A campanha ${pior.nome} gastou ${reais(pior.gastoCentavos)} sem nenhuma conversa.` +
        (outras > 0 ? ` Mais ${contagem(outras, "campanha", "campanhas")} na mesma situação.` : ""),
      acao: { rotulo: "Ver campanhas", href: "/anuncios" },
    });
  }

  if (e.diasDeVerba !== null && e.diasDeVerba < DIAS_DE_VERBA_PARA_AVISAR) {
    lista.push({
      chave: "verba",
      texto:
        e.diasDeVerba <= 0
          ? "A verba acaba hoje no ritmo atual."
          : `A verba acaba em ${contagem(e.diasDeVerba, "dia", "dias")} no ritmo atual.`,
      acao: { rotulo: "Ver verba", href: "/anuncios/verba" },
    });
  }

  return lista.slice(0, 3);
}

/** Dias inteiros de hoje até a data em que a verba acaba. */
export function diasAte(acabaEm: string | null, hoje: Date): number | null {
  if (!acabaEm) return null;
  const fim = new Date(`${acabaEm.slice(0, 10)}T12:00:00`);
  const inicio = new Date(hoje);
  inicio.setHours(12, 0, 0, 0);
  return Math.round((fim.getTime() - inicio.getTime()) / 86_400_000);
}
