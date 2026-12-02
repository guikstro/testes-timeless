import type { PerfilDoNegocio } from "./perfil-do-negocio";

/**
 * As palavras do painel no idioma do negócio do cliente.
 *
 * Um escritório de advocacia fecha contratos, uma clínica marca consultas, um
 * restaurante recebe pedidos, uma imobiliária agenda visitas. O funil é o
 * mesmo por baixo (lead, qualificado, agendado, fechado), mas falar "venda"
 * para um advogado ou "contrato" para uma pizzaria faz o painel parecer de
 * outra empresa. A escolha sai do tipo de negócio preenchido no perfil; sem
 * perfil, vale o vocabulário neutro.
 */
export interface Vocabulario {
  /** Quem chega. "Contatos", "Pacientes"... */
  contatos: string;
  /** A etapa de agendamento, no plural e no singular sem artigo ("já tem consulta marcada"). */
  agendados: string;
  agendado: string;
  /** O resultado final, no plural e no singular. */
  fechados: string;
  fechado: string;
  /** O verbo do resultado: "fechou contrato", "virou paciente". */
  verboDoFechamento: string;
}

const NEUTRO: Vocabulario = {
  contatos: "Contatos",
  agendados: "Agendamentos", agendado: "agendamento",
  fechados: "Vendas",
  fechado: "venda",
  verboDoFechamento: "comprou",
};

const POR_SEGMENTO: { padrao: RegExp; vocabulario: Vocabulario }[] = [
  {
    padrao: /advoga|jur[ií]dic|direito|escrit[oó]rio de adv|previdenci|trabalhist/i,
    vocabulario: { contatos: "Contatos", agendados: "Consultas marcadas", agendado: "consulta marcada", fechados: "Contratos", fechado: "contrato", verboDoFechamento: "fechou contrato" },
  },
  {
    padrao: /cl[ií]nica|odonto|dentist|m[eé]dic|sa[uú]de|est[eé]tic|fisio|psic|nutri|dermat|vet/i,
    vocabulario: { contatos: "Contatos", agendados: "Consultas marcadas", agendado: "consulta marcada", fechados: "Pacientes", fechado: "paciente", verboDoFechamento: "virou paciente" },
  },
  {
    padrao: /restaurante|pizz|hamburg|lanchonete|delivery|aliment|padaria|cafeteria|a[cç]a[ií]|sushi|bar\b/i,
    vocabulario: { contatos: "Contatos", agendados: "Reservas", agendado: "reserva", fechados: "Pedidos", fechado: "pedido", verboDoFechamento: "fez pedido" },
  },
  {
    padrao: /imobili|im[oó]ve|corretor|loteamento|constru/i,
    vocabulario: { contatos: "Contatos", agendados: "Visitas marcadas", agendado: "visita marcada", fechados: "Negócios fechados", fechado: "negócio", verboDoFechamento: "fechou negócio" },
  },
  {
    padrao: /escola|curso|faculdade|ensino|idioma|educa/i,
    vocabulario: { contatos: "Interessados", agendados: "Visitas e aulas", agendado: "visita ou aula marcada", fechados: "Matrículas", fechado: "matrícula", verboDoFechamento: "se matriculou" },
  },
  {
    padrao: /academia|crossfit|pilates|studio|est[uú]dio/i,
    vocabulario: { contatos: "Interessados", agendados: "Aulas experimentais", agendado: "aula experimental", fechados: "Matrículas", fechado: "matrícula", verboDoFechamento: "se matriculou" },
  },
  {
    padrao: /sal[aã]o|barbearia|beleza|manicure|cabele/i,
    vocabulario: { contatos: "Contatos", agendados: "Horários marcados", agendado: "horário marcado", fechados: "Atendimentos", fechado: "atendimento", verboDoFechamento: "foi atendido" },
  },
  {
    padrao: /consultoria|ag[eê]ncia|servi[cç]o|software|saas|b2b|marketing/i,
    vocabulario: { contatos: "Contatos", agendados: "Reuniões", agendado: "reunião", fechados: "Clientes fechados", fechado: "cliente", verboDoFechamento: "fechou" },
  },
];

export function vocabularioDe(perfil: Pick<PerfilDoNegocio, "tipoDeNegocio" | "oferta"> | null | undefined): Vocabulario {
  const texto = [perfil?.tipoDeNegocio, perfil?.oferta].filter(Boolean).join(" ");
  if (!texto) return NEUTRO;
  return POR_SEGMENTO.find((s) => s.padrao.test(texto))?.vocabulario ?? NEUTRO;
}
