import { contagem } from "@/lib/plural";
import { reais } from "@/lib/campanhas/resultado";

/**
 * O Início em linguagem de dono de negócio (Fase 6C, aprovado em 07/12/2026):
 * uma frase que responde "o mês está bom?" e dois cartões, o anúncio que está
 * funcionando e o que precisa trocar. Os números ficam no detalhe, para quem
 * quiser abrir. Tudo aqui é regra fixa sobre números medidos: nada é estimado.
 */

export interface NumerosDoPeriodo {
  /** Clientes vindos de anúncio (reunião marcada ou venda). */
  clientesDeAnuncio: number;
  /** Todos os clientes, de anúncio, link ou contato direto. */
  clientes: number;
  conversasRastreadas: number;
  investidoCentavos: number;
  custoPorClienteCentavos: number | null;
}

export interface FraseDoTopo {
  /** A frase grande. O número fica à parte para ganhar destaque. */
  antes: string;
  destaque: string;
  depois: string;
  /** A linha de apoio: dinheiro e custo de cada cliente. Null sem investimento. */
  apoio: string | null;
}

/** ", 3 deles pelos anúncios": quando a frase conta todos os clientes, diz quantos vieram de anúncio. */
function parteDosAnuncios(atual: NumerosDoPeriodo, comAnuncio: boolean): string {
  if (comAnuncio || atual.clientesDeAnuncio <= 0 || atual.clientesDeAnuncio >= atual.clientes) return "";
  return `, ${atual.clientesDeAnuncio === 1 ? "um" : atual.clientesDeAnuncio} deles pelos anúncios`;
}

/** "9 clientes" com a comparação, em uma frase que qualquer pessoa entende. */
export function fraseDoTopo(atual: NumerosDoPeriodo, anterior: NumerosDoPeriodo | null, periodoNaFrase: string): FraseDoTopo {
  const comAnuncio = atual.investidoCentavos > 0;
  const quantos = comAnuncio ? atual.clientesDeAnuncio : atual.clientes;
  const antes = anterior ? (comAnuncio ? anterior.clientesDeAnuncio : anterior.clientes) : null;

  let frase: Omit<FraseDoTopo, "apoio">;
  if (quantos > 0) {
    frase = {
      antes: comAnuncio ? "Seus anúncios trouxeram " : "Você ganhou ",
      destaque: contagem(quantos, "cliente", "clientes"),
      depois: ` ${periodoNaFrase}${comparaClientes(quantos, antes)}${parteDosAnuncios(atual, comAnuncio)}.`,
    };
  } else if (atual.conversasRastreadas > 0) {
    frase = {
      antes: "",
      destaque: contagem(atual.conversasRastreadas, "pessoa chamou", "pessoas chamaram"),
      depois: ` no WhatsApp ${periodoNaFrase}, e ninguém virou cliente ainda.`,
    };
  } else {
    frase = { antes: "Ninguém chamou no WhatsApp ", destaque: "", depois: `${periodoNaFrase}.` };
  }

  let apoio: string | null = null;
  if (comAnuncio) {
    // A tabela de anúncios logo abaixo soma só os de anúncio: o total vem dito aqui, para os números baterem.
    const semAnuncio = atual.clientes - atual.clientesDeAnuncio;
    const total = semAnuncio > 0 ? `Ao todo foram ${contagem(atual.clientes, "cliente", "clientes")}, ${contagem(semAnuncio, "chegou", "chegaram")} sem anúncio. ` : "";
    apoio = `${total}Você investiu ${reais(atual.investidoCentavos)}.`;
    if (atual.custoPorClienteCentavos !== null && quantos > 0) {
      apoio += ` Cada cliente saiu por ${reais(atual.custoPorClienteCentavos)}`;
      const custoAntes = anterior?.custoPorClienteCentavos ?? null;
      if (custoAntes !== null && custoAntes > 0) {
        const mudou = (atual.custoPorClienteCentavos - custoAntes) / custoAntes;
        apoio += mudou <= -0.05 ? ", mais barato que no período anterior." : mudou >= 0.05 ? ", mais caro que no período anterior." : ", o mesmo do período anterior.";
      } else {
        apoio += ".";
      }
    }
  }
  return { ...frase, apoio };
}

/**
 * A frase do topo sem o WhatsApp medindo: não há cliente para contar, mas o
 * dinheiro dos anúncios continua indo. A frase diz quanto foi e o que as
 * próprias plataformas contaram, em vez de abrir direto numa tabela.
 */
export function fraseSemMedicao(
  numeros: { investidoCentavos: number; conversasSegundoAMeta: number | null; cliquesNoAnuncio: number | null },
  periodoNaFrase: string,
): FraseDoTopo {
  if (numeros.investidoCentavos <= 0) {
    return { antes: "Nenhum gasto em anúncios ", destaque: "", depois: `${periodoNaFrase}.`, apoio: null };
  }
  const apoio = numeros.conversasSegundoAMeta
    ? `Segundo a Meta, ${contagem(numeros.conversasSegundoAMeta, "conversa começou", "conversas começaram")} pelos anúncios.`
    : numeros.cliquesNoAnuncio
      ? `${contagem(numeros.cliquesNoAnuncio, "pessoa clicou", "pessoas clicaram")} nos anúncios.`
      : null;
  return { antes: "Você investiu ", destaque: reais(numeros.investidoCentavos), depois: ` em anúncios ${periodoNaFrase}.`, apoio };
}

function comparaClientes(agora: number, antes: number | null): string {
  if (antes === null) return "";
  const diferenca = agora - antes;
  if (diferenca > 0) return `, ${diferenca} a mais que no período anterior`;
  if (diferenca < 0) return `, ${-diferenca} a menos que no período anterior`;
  return ", o mesmo número do período anterior";
}

/** Uma campanha com os números que o cartão usa. */
export interface CampanhaDoInicio {
  externalId: string;
  nome: string;
  plataforma: string;
  gastoCentavos: number;
  cliques: number | null;
  conversas: number;
  qualificados: number;
  clientes: number;
  /** O custo de cada cliente no período anterior, para comparar. */
  custoPorClienteAntesCentavos: number | null;
}

export interface Cartao {
  campanha: CampanhaDoInicio;
  frase: string;
  explicacao: string;
  custoPorClienteCentavos: number | null;
}

/** Abaixo disso o gasto é pequeno demais para chamar a campanha de problema. */
export const GASTO_MINIMO_PARA_TROCAR_CENTAVOS = 10_000;
/** Quanto mais caro que o melhor um cliente precisa sair para a campanha "precisar trocar". */
export const VEZES_MAIS_CARO = 1.5;

const custo = (c: CampanhaDoInicio) => (c.clientes > 0 && c.gastoCentavos > 0 ? Math.round(c.gastoCentavos / c.clientes) : null);

const nomeDaPlataforma = (p: string) => (p === "GOOGLE" ? "no Google" : p === "META" ? "na Meta" : "");

/** O anúncio que mais trouxe clientes pelo menor preço. Null quando nenhum trouxe. */
export function oQueFunciona(campanhas: CampanhaDoInicio[]): Cartao | null {
  const comCliente = campanhas.filter((c) => c.clientes > 0 && c.gastoCentavos > 0);
  if (comCliente.length === 0) return null;
  const melhor = [...comCliente].sort((a, b) => custo(a)! - custo(b)! || b.clientes - a.clientes)[0];
  const total = comCliente.reduce((soma, c) => soma + c.clientes, 0);
  const cada = custo(melhor)!;
  const onde = nomeDaPlataforma(melhor.plataforma);
  const frase =
    comCliente.length === 1 || melhor.clientes === total
      ? `"${melhor.nome}"${onde ? ` ${onde}` : ""} trouxe ${contagem(melhor.clientes, "cliente", "clientes")}.`
      : `"${melhor.nome}"${onde ? ` ${onde}` : ""} trouxe ${melhor.clientes} dos ${total} clientes dos anúncios.`;
  const antes = melhor.custoPorClienteAntesCentavos;
  const explicacao =
    `É o anúncio com o cliente mais barato: cada um custou ${reais(cada)}.` +
    (antes !== null && antes > 0 && antes !== cada
      ? ` No período anterior, custava ${reais(antes)}.`
      : "");
  return { campanha: melhor, frase, explicacao, custoPorClienteCentavos: cada };
}

/**
 * O anúncio que gasta e não devolve: sem cliente nenhum, ou com cada cliente
 * custando bem mais que no melhor. Entre os candidatos, o que mais gastou.
 */
export function oQueTrocar(campanhas: CampanhaDoInicio[], melhor: Cartao | null): Cartao | null {
  const total = campanhas.reduce((soma, c) => soma + c.gastoCentavos, 0);
  const piso = Math.max(GASTO_MINIMO_PARA_TROCAR_CENTAVOS, total * 0.1);
  const referencia = melhor?.custoPorClienteCentavos ?? null;
  const candidatos = campanhas.filter((c) => {
    if (c.externalId === melhor?.campanha.externalId || c.gastoCentavos < piso) return false;
    const cada = custo(c);
    return cada === null || (referencia !== null && cada >= referencia * VEZES_MAIS_CARO);
  });
  if (candidatos.length === 0) return null;
  const pior = [...candidatos].sort((a, b) => b.gastoCentavos - a.gastoCentavos)[0];
  const cada = custo(pior);
  const onde = nomeDaPlataforma(pior.plataforma);
  const nome = `"${pior.nome}"${onde ? ` ${onde}` : ""}`;

  if (cada === null) {
    const explicacao =
      pior.conversas === 0
        ? "Ninguém chamou no WhatsApp a partir dele. Vale rever o público ou o texto do anúncio."
        : `${contagem(pior.conversas, "pessoa chamou", "pessoas chamaram")} no WhatsApp, mas ninguém virou cliente.`;
    return { campanha: pior, frase: `${nome} gastou ${reais(pior.gastoCentavos)} e não trouxe cliente.`, explicacao, custoPorClienteCentavos: null };
  }
  const vezes = referencia ? cada / referencia : null;
  const comparacao =
    vezes !== null && melhor
      ? vezes >= 1.8
        ? `, ${vezes >= 2.5 ? `${Math.round(vezes)} vezes` : "quase o dobro"} do que em "${melhor.campanha.nome}".`
        : `, ${Math.round((vezes - 1) * 100)}% mais que em "${melhor.campanha.nome}".`
      : ".";
  return {
    campanha: pior,
    frase: `${nome} gastou ${reais(pior.gastoCentavos)} e trouxe ${contagem(pior.clientes, "cliente", "clientes")}.`,
    explicacao: `Cada cliente custou ${reais(cada)}${comparacao}`,
    custoPorClienteCentavos: cada,
  };
}

/** Onde o caminho perde mais gente, para marcar no detalhe. */
export function maiorPerda(passos: { valor: number | null }[]): number | null {
  let indice: number | null = null;
  let pior = 0;
  for (let i = 1; i < passos.length; i++) {
    const antes = passos[i - 1].valor;
    const agora = passos[i].valor;
    if (antes === null || agora === null || antes === 0) continue;
    const perda = 1 - agora / antes;
    if (perda > pior) {
      pior = perda;
      indice = i;
    }
  }
  return indice;
}
