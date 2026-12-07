import type { FraseDoTopo } from "./leitura-simples";

const inteiro = (n: number) => n.toLocaleString("pt-BR");
const contagem = (n: number, um: string, varios: string) => `${inteiro(n)} ${n === 1 ? um : varios}`;

/**
 * A frase do topo de Conteúdo, no mesmo desenho do Início: o que o Instagram
 * trouxe de negócio primeiro (conversas), e o alcance só quando não houve
 * conversa. A linha de apoio aponta a publicação que mais trouxe gente.
 */
export function fraseDoConteudo(
  totais: { publicacoes: number; alcance: number; visualizacoes: number; conversas: number },
  melhor: { publicadoEm: string; conversas: number } | null,
  periodoNaFrase: string,
): FraseDoTopo {
  if (totais.publicacoes === 0 && totais.conversas === 0) {
    return { antes: "Nenhuma publicação ", destaque: "", depois: `${periodoNaFrase}.`, apoio: null };
  }
  const frase =
    totais.conversas > 0
      ? {
          antes: "O Instagram trouxe ",
          destaque: contagem(totais.conversas, "conversa", "conversas"),
          depois: ` no WhatsApp ${periodoNaFrase}.`,
        }
      : {
          antes: "Suas publicações chegaram a ",
          destaque: contagem(totais.alcance, "conta", "contas"),
          depois: ` ${periodoNaFrase}, e ninguém chamou no WhatsApp por elas ainda.`,
        };
  const partes = [`${contagem(totais.publicacoes, "publicação", "publicações")} e ${contagem(totais.visualizacoes, "visualização", "visualizações")}.`];
  if (melhor && melhor.conversas > 0) {
    const [, mes, dia] = melhor.publicadoEm.slice(0, 10).split("-");
    partes.push(`A que mais trouxe gente foi a de ${dia}/${mes}, com ${contagem(melhor.conversas, "conversa", "conversas")}.`);
  }
  return { ...frase, apoio: partes.join(" ") };
}
