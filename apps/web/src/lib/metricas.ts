/**
 * Os números da camada única da API (GET /metricas e `overview.metricas`).
 * As definições estão em docs/metricas.md; nenhuma tela recalcula estes
 * números por conta própria.
 */
export interface Metricas {
  periodo: { de: string; ate: string };
  cliquesNoAnuncio: number | null;
  cliquesNoLink: number;
  chegouAoWhatsApp: number;
  conversas: number;
  conversasDeAnuncio: number;
  conversasDeLink: number;
  conversasRastreadas: number;
  conversasDiretas: number;
  foraDasMetricas: number;
  clientes: number;
  clientesDeAnuncio: number;
  vendasConfirmadas: number;
  receitaConfirmadaCentavos: number;
  vendasAConfirmar: number;
  investidoCentavos: number;
  investidoPorPlataforma: { META: number; GOOGLE: number };
  custoPorConversaCentavos: number | null;
  custoPorClienteCentavos: number | null;
  conversasSegundoAMeta: number | null;
}
