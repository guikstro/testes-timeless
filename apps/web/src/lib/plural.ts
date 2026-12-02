/** "1 lead", "2 leads", "0 leads": o número com a palavra no singular ou no plural. */
export function contagem(quantos: number, singular: string, plural: string): string {
  return `${quantos.toLocaleString("pt-BR")} ${quantos === 1 ? singular : plural}`;
}
