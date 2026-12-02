import { reais } from "@/lib/campanhas/resultado";
import { contagem } from "@/lib/plural";

/**
 * "O que fazer" no Início: até três avisos, por regra simples, até a IA da
 * Fase 5 assumir. Cada um diz o fato e leva aonde se resolve.
 *
 * As regras foram aprovadas em 02/12/2026:
 * - campanha que gastou mais de R$ 150 sem nenhuma conversa no período;
 * - contato esperando resposta há mais de 24 horas;
 * - verba que acaba em menos de 5 dias no ritmo atual.
 */
export interface Recomendacao {
  chave: string;
  texto: string;
  acao: { rotulo: string; href: string };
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
