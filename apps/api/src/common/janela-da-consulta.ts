import { hojeLocal } from "./tempo";

const DIA = /^\d{4}-\d{2}-\d{2}$/;
const MAXIMO_DE_DIAS = 366;

/** Período de uma tela: dois dias civis inclusivos e quantos dias isso dá. */
export interface Janela {
  de: string;
  ate: string;
  dias: number;
}

function somaDias(dia: string, n: number): string {
  const d = new Date(`${dia}T12:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function diasEntre(de: string, ate: string): number {
  return Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000) + 1;
}

/**
 * O período pedido por uma tela. `de` e `ate` mandam quando vêm os dois e
 * fazem sentido (o período global: Este mês, Mês anterior, Personalizado);
 * senão vale `days`, contado até hoje, como antes. Datas no futuro param em
 * hoje, e períodos longos demais são cortados no teto.
 */
export function janelaDaConsulta(
  pedido: { days?: number | string; de?: string; ate?: string },
  hoje: string = hojeLocal(),
  padrao = 30,
): Janela {
  if (pedido.de && pedido.ate && DIA.test(pedido.de) && DIA.test(pedido.ate) && pedido.de <= pedido.ate) {
    const ate = pedido.ate > hoje ? hoje : pedido.ate;
    const de = pedido.de > ate ? ate : pedido.de;
    const dias = Math.min(diasEntre(de, ate), MAXIMO_DE_DIAS);
    return { de: somaDias(ate, -(dias - 1)), ate, dias };
  }
  const n = Number(pedido.days);
  const dias = Number.isInteger(n) && n >= 1 && n <= MAXIMO_DE_DIAS ? n : padrao;
  return { de: somaDias(hoje, -(dias - 1)), ate: hoje, dias };
}
