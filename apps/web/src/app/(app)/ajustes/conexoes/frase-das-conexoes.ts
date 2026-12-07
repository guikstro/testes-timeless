

const lista = (nomes: string[]) =>
  nomes.length <= 1 ? (nomes[0] ?? "") : `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;

/**
 * A frase do topo de Conexões, no padrão do Início: primeiro o que precisa de
 * atenção, depois o que está funcionando, e por último o que não é usado.
 */
export function fraseDasConexoes(estados: { nome: string; tom: string }[]): {
  frase: string;
  alerta: boolean;
  apoio: string | null;
} {
  const problemas = estados.filter((e) => e.tom === "danger" || e.tom === "warning").map((e) => e.nome);
  const ok = estados.filter((e) => e.tom === "success").map((e) => e.nome);
  const parados = estados.filter((e) => e.tom === "neutral").map((e) => e.nome);

  const apoio = [
    problemas.length && ok.length ? `${lista(ok)} ${ok.length === 1 ? "está funcionando" : "estão funcionando"}.` : null,
    parados.length ? `Sem uso: ${lista(parados)}.` : null,
  ]
    .filter(Boolean)
    .join(" ");

  if (problemas.length) {
    return {
      frase: `${lista(problemas)} ${problemas.length === 1 ? "precisa" : "precisam"} de atenção.`,
      alerta: true,
      apoio: apoio || null,
    };
  }
  if (ok.length) {
    return {
      frase: `${lista(ok)} ${ok.length === 1 ? "está funcionando" : "estão funcionando"}.`,
      alerta: false,
      apoio: apoio || null,
    };
  }
  return { frase: "Nenhuma conexão em uso ainda.", alerta: false, apoio: "Comece pelo WhatsApp, por onde os contatos chegam." };
}
