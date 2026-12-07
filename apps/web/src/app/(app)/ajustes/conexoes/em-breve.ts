/**
 * Conexões que ainda não existem, listadas para o cliente saber o que vem.
 *
 * Cada uma diz o que muda para ele, e não o nome técnico da integração. As que
 * só fazem sentido para quem recebe contatos (agenda, pagamento, CRM) somem
 * para quem trabalha só com presença local.
 */
export interface ConexaoEmBreve {
  nome: string;
  oQueFaz: string;
  soComContatos: boolean;
}

export const CONEXOES_EM_BREVE: readonly ConexaoEmBreve[] = [
  {
    nome: "TikTok Ads",
    oQueFaz: "Gasto e contatos das campanhas do TikTok ao lado das outras.",
    soComContatos: false,
  },
  {
    nome: "Google Meu Negócio",
    oQueFaz: "Ligações, rotas e visitas ao perfil da empresa no Google.",
    soComContatos: false,
  },
  {
    nome: "Google Agenda e Calendly",
    oQueFaz: "Reunião marcada move o contato no funil sozinha.",
    soComContatos: true,
  },
  {
    nome: "Asaas, Mercado Pago e Stripe",
    oQueFaz: "Pagamento recebido confirma a venda, sem lançar à mão.",
    soComContatos: true,
  },
  {
    nome: "RD Station e HubSpot",
    oQueFaz: "Ligação direta com esses CRMs, sem configurar o envio.",
    soComContatos: true,
  },
  {
    nome: "Google Planilhas",
    oQueFaz: "Os contatos e as vendas numa planilha que se atualiza sozinha.",
    soComContatos: false,
  },
];

export function conexoesEmBreve(comContatos: boolean): ConexaoEmBreve[] {
  return CONEXOES_EM_BREVE.filter((c) => comContatos || !c.soComContatos);
}
