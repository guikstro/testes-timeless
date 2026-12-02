import type { Vocabulario } from "@/lib/vocabulario";

/**
 * Os textos da interface do cliente, por tela (Fase 3).
 *
 * Regras: título afirmativo, explicação no ⓘ e não em subtítulo, "contato" e
 * não "lead", sem exclamação, sem emoji. As palavras que mudam com o tipo de
 * negócio (contrato, paciente, pedido) vêm de `lib/vocabulario.ts`: aqui só se
 * monta a frase com elas.
 */
export const textos = {
  inicio: {
    oQueEhCliente: (v: Vocabulario) => `Cliente é quem já tem ${v.agendado} ou ${v.verboDoFechamento}.`,
    semClienteAinda: (v: Vocabulario, diretas: number) =>
      `Nenhum cliente ainda. Cliente é quem já tem ${v.agendado} ou ${v.verboDoFechamento}.` +
      (diretas > 0 ? ` Mais ${diretas} ${diretas === 1 ? "conversa direta" : "conversas diretas"}, sem anúncio.` : ""),
  },
};
