/**
 * As contas do card do mês, puras para serem testadas sem gerar imagem.
 */

const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

export interface MesDoCard {
  /** "2026-11" */
  chave: string;
  de: string;
  ate: string;
  /** "novembro de 2026" ou "dezembro, até o dia 8" */
  rotulo: string;
  /** "Novembro de 2026" */
  titulo: string;
}

const doisDigitos = (n: number) => String(n).padStart(2, "0");

/**
 * O mês do card: o pedido (AAAA-MM) ou, sem pedido, o mês anterior, que é o
 * último fechado. O mês corrente vai até hoje, e nunca um mês futuro.
 */
export function mesDoCard(pedido: string | null | undefined, hoje: string): MesDoCard {
  const [anoHoje, mesHoje, diaHoje] = hoje.split("-").map(Number);
  let ano: number;
  let mes: number;
  const valido = pedido && /^\d{4}-(0[1-9]|1[0-2])$/.test(pedido) ? pedido : null;
  if (valido && valido <= `${anoHoje}-${doisDigitos(mesHoje)}`) {
    [ano, mes] = valido.split("-").map(Number);
  } else {
    ano = mesHoje === 1 ? anoHoje - 1 : anoHoje;
    mes = mesHoje === 1 ? 12 : mesHoje - 1;
  }
  const chave = `${ano}-${doisDigitos(mes)}`;
  const corrente = ano === anoHoje && mes === mesHoje;
  const ultimoDia = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const ate = corrente ? hoje : `${chave}-${doisDigitos(ultimoDia)}`;
  const nome = MESES[mes - 1];
  return {
    chave,
    de: `${chave}-01`,
    ate,
    rotulo: corrente ? `${nome}, até o dia ${diaHoje}` : `${nome} de ${ano}`,
    titulo: `${nome.charAt(0).toUpperCase()}${nome.slice(1)} de ${ano}`,
  };
}

/** Os números que entram no card. Venda sem valor não vira "R$ 0". */
export function linhasDoCard(m: {
  conversas: number;
  clientes: number;
  receitaCentavos: number;
}): { numero: string; texto: string }[] {
  const inteiro = (n: number) => n.toLocaleString("pt-BR");
  const linhas = [
    { numero: inteiro(m.conversas), texto: m.conversas === 1 ? "contato novo" : "contatos novos" },
    { numero: inteiro(m.clientes), texto: m.clientes === 1 ? "cliente" : "clientes" },
  ];
  if (m.receitaCentavos > 0) {
    linhas.push({
      numero: (m.receitaCentavos / 100).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
        maximumFractionDigits: 0,
      }),
      texto: "em vendas",
    });
  }
  return linhas;
}
