export interface SituacaoDaVerba {
  amountCents: number;
  de: string;
  ate: string | null;
  gastoCentavos: number;
  saldoCentavos: number;
  consumidoPorCento: number | null;
  diasCorridos: number;
  diasRestantes: number | null;
  ritmoDiarioCentavos: number | null;
  acabaEm: string | null;
  ritmoIdealCentavos: number | null;
}

export interface DesempenhoDoAnuncio {
  adId: string;
  externalId: string;
  name: string;
  status: string;
  campanha: string;
  /** Ausentes na API anterior. */
  campanhaExternalId?: string | null;
  imagemUrl?: string | null;
  gastoCentavos: number;
  impressoes: number;
  cliques: number;
  leads: number;
  qualificados: number;
  vendas: number;
  receitaCentavos: number;
  custoPorLeadCentavos: number | null;
  custoPorVendaCentavos: number | null;
  retorno: number | null;
}

/** Um dia do extrato. `gastoCentavos` é null nos dias que ainda não aconteceram. */
export interface DiaDeGasto {
  dia: string;
  gastoCentavos: number | null;
  acumuladoCentavos: number | null;
}

export type MetodoDeIdentificacao = "CTWA_REFERRAL" | "TRACKING_LINK" | "UNKNOWN";

/** Até onde a identificação de origem chega, e o que fica de fora dela. */
export interface Identificacao {
  total: number;
  atePeloAnuncio: number;
  deAnuncioDesconhecido: number;
  semNivelDeAnuncio: number;
  semOrigem: number;
  porMetodo: Record<MetodoDeIdentificacao, number>;
  coberturaPorCento: number | null;
}

export interface Anuncios {
  periodo: { de: string; ate: string };
  anuncios: DesempenhoDoAnuncio[];
  semAnuncio: number;
  totais: {
    gastoCentavos: number;
    leads: number;
    vendas: number;
    receitaCentavos: number;
    semRetorno: number;
  };
  porDia: DiaDeGasto[];
  identificacao: Identificacao;
  /** De onde o número veio e de quando ele é. Ver o rodapé da tela. */
  procedencia: {
    fonte: string | null;
    sincronizadoEm: string | null;
    status: string | null;
    erro: string | null;
  };
}

export interface StatusDaConta {
  codigo: number;
  rotulo: string;
  gravidade: "ok" | "atencao" | "parada";
  oQueFazer: string | null;
}

/** O que a Meta diz da conta de anúncios. Null quando não há conexão. */
export interface SaudeDaConta {
  nome: string | null;
  moeda: string | null;
  status: StatusDaConta | null;
  tetoCentavos: number | null;
  /** Acumulado contra o teto, **não** o gasto do período. */
  acumuladoCentavos: number | null;
  restanteDoTetoCentavos: number | null;
  tetoConsumidoPorCento: number | null;
  saldoCentavos: number | null;
  lidoEm: string | null;
  gravidade: "ok" | "atencao" | "parada";
}

export interface Verba {
  id: string;
  startsOn: string;
  endsOn: string | null;
  amountCents: number;
  label: string | null;
}

export interface SaldoPorRecargas {
  recarregadoCentavos: number;
  gastoDesdeCentavos: number;
  saldoCentavos: number;
  desde: string;
  ultimaRecarga: { valorCentavos: number; pagoEm: string };
}

export interface Recargas {
  saldos: Partial<Record<"GOOGLE" | "META", SaldoPorRecargas | null>>;
  recargas: { id: string; plataforma: "GOOGLE" | "META"; valorCentavos: number; pagoEm: string; observacao: string | null }[];
}
