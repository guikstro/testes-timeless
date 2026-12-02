import { Injectable } from "@nestjs/common";
import type { InsightDaMidiaNaMeta, MidiaDoInstagramNaMeta, PerfilDoInstagramNaMeta } from "./insights-do-instagram";
import { MetaApiError } from "./meta-api-error";
import { segundosAteLiberar } from "./limite-da-meta";
import {
  MetaAd,
  MetaAdSet,
  MetaCampaign,
  MetaConversionEventPayload,
  MetaConversionsApiResponse,
  MetaErrorResponse,
  MetaInsight,
  MetaInsightDaPagina,
  MetaPagedResponse,
  MetaPagina,
} from "./meta-graph-types";

/** O objeto da conta de anúncios, com os campos que este produto lê. */
export interface MetaAccountHealth {
  name?: string;
  currency?: string;
  account_status?: number;
  spend_cap?: string;
  amount_spent?: string;
  balance?: string;
}

/**
 * A versão da API. A Meta desliga cada uma cerca de dois anos depois de
 * lançada, e a chamada a uma versão desligada falha ou é empurrada para outra
 * sem aviso: a v21 parou em junho de 2026. Trocar aqui troca para tudo,
 * inclusive a API de Conversões.
 */
export const VERSAO_DA_GRAPH_API = "v25.0";

const DEFAULT_BASE_URL = `https://graph.facebook.com/${VERSAO_DA_GRAPH_API}`;

/**
 * Itens por página.
 *
 * Sem isto a Meta devolve 25 por vez, e cada página é uma chamada contada no
 * limite de uso da conta: 300 anúncios eram 12 chamadas só para listá-los, e
 * uma semana de números por anúncio passava de cem. O app em modo de
 * desenvolvimento tem limite baixo, e a sincronia inteira parava ali, sem
 * trazer nada. As listas levam só id, nome e status, então 500 por página é
 * leve; os números vêm com as ações de cada anúncio, e ficam em 100, o
 * tamanho que a própria Meta tolera sem pedir para reduzir a consulta.
 */
const ITENS_POR_PAGINA = "500";
const LINHAS_DE_NUMEROS_POR_PAGINA = "100";

export interface InsightsRange {
  since: string; // "YYYY-MM-DD"
  until: string; // "YYYY-MM-DD"
}

/**
 * Thin, typed wrapper over the Graph API endpoints this product actually
 * needs. `baseUrl` is overridable via META_GRAPH_API_BASE_URL specifically
 * so it can be pointed at a local mock server in tests/dev — there are no
 * real Meta credentials in this environment, so the full HTTP contract
 * (pagination, error shapes) is validated against a test double that mimics
 * Meta's documented responses, not against the live API. See
 * docs/META_ADS.md for exactly what real credentials would be needed.
 */
@Injectable()
export class MetaGraphClient {
  private readonly baseUrl = process.env.META_GRAPH_API_BASE_URL ?? DEFAULT_BASE_URL;

  async getCampaigns(adAccountId: string, accessToken: string): Promise<MetaCampaign[]> {
    const url = this.buildUrl(`/${adAccountId}/campaigns`, accessToken, {
      // O objetivo vem na mesma chamada: nenhuma página a mais no limite da Meta.
      fields: "id,name,status,created_time,objective",
      limit: ITENS_POR_PAGINA,
    });
    return this.fetchAllPages<MetaCampaign>(url);
  }

  async getAdSets(adAccountId: string, accessToken: string): Promise<MetaAdSet[]> {
    const url = this.buildUrl(`/${adAccountId}/adsets`, accessToken, {
      fields: "id,name,status,campaign_id",
      limit: ITENS_POR_PAGINA,
    });
    return this.fetchAllPages<MetaAdSet>(url);
  }

  async getAds(adAccountId: string, accessToken: string): Promise<MetaAd[]> {
    const url = this.buildUrl(`/${adAccountId}/ads`, accessToken, {
      // A capa em 600 px: o padrão é 64, pequeno demais para reconhecer o anúncio.
      fields: "id,name,status,adset_id,creative{image_url,thumbnail_url}",
      thumbnail_width: "600",
      thumbnail_height: "600",
      limit: ITENS_POR_PAGINA,
    });
    return this.fetchAllPages<MetaAd>(url);
  }

  /**
   * Desempenho diário, pedido no nível do anúncio.
   *
   * Era pedido no nível da campanha, e por isso o produto sabia qual criativo
   * trouxe cada lead mas não quanto ele custou. Uma chamada só resolve os dois
   * níveis: o gasto por anúncio vem direto, e o da campanha sai da soma destas
   * mesmas linhas por `campaign_id`.
   *
   * Impressões e cliques não custam chamada extra e separam dois diagnósticos
   * que o gasto sozinho confunde: o anúncio não está sendo visto, ou está
   * sendo visto e ninguém clica.
   */
  async getInsights(adAccountId: string, accessToken: string, range: InsightsRange): Promise<MetaInsight[]> {
    const url = this.buildUrl(`/${adAccountId}/insights`, accessToken, {
      level: "ad",
      fields: "campaign_id,adset_id,ad_id,spend,impressions,clicks,actions",
      time_increment: "1",
      time_range: JSON.stringify({ since: range.since, until: range.until }),
      limit: LINHAS_DE_NUMEROS_POR_PAGINA,
    });
    return this.fetchAllPages<MetaInsight>(url);
  }

  /**
   * A Página do Facebook, e o token dela.
   *
   * O token do usuário do sistema não lê os Insights direto: a Meta exige o
   * token da própria Página, que ela devolve aqui quando o usuário do sistema
   * tem a Página entre os ativos dele.
   */
  async getPagina(paginaId: string, accessToken: string): Promise<MetaPagina> {
    const url = this.buildUrl(`/${paginaId}`, accessToken, { fields: "id,name,access_token" });
    const response = await fetch(url);
    const body = await response.json();
    this.throwIfError(response, body);
    return body as MetaPagina;
  }

  /** O perfil comercial do Instagram ligado à Página, ou null quando não há. */
  async getInstagramDaPagina(paginaId: string, tokenDaPagina: string): Promise<PerfilDoInstagramNaMeta | null> {
    const url = this.buildUrl(`/${paginaId}`, tokenDaPagina, {
      fields: "instagram_business_account{id,username,name,profile_picture_url,followers_count,media_count}",
    });
    const response = await fetch(url);
    const body = await response.json();
    this.throwIfError(response, body);
    return (body as { instagram_business_account?: PerfilDoInstagramNaMeta }).instagram_business_account ?? null;
  }

  /** As publicações mais recentes, sem seguir para as antigas. */
  async getMidiasDoInstagram(igId: string, tokenDaPagina: string, limite: number): Promise<MidiaDoInstagramNaMeta[]> {
    const url = this.buildUrl(`/${igId}/media`, tokenDaPagina, {
      fields: "id,caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp,like_count,comments_count",
      limit: String(limite),
    });
    const response = await fetch(url);
    const body = await response.json();
    this.throwIfError(response, body);
    return ((body as { data?: MidiaDoInstagramNaMeta[] }).data ?? []) as MidiaDoInstagramNaMeta[];
  }

  async getInsightsDaMidia(mediaId: string, tokenDaPagina: string, metricas: readonly string[]): Promise<InsightDaMidiaNaMeta[]> {
    const url = this.buildUrl(`/${mediaId}/insights`, tokenDaPagina, { metric: metricas.join(",") });
    const response = await fetch(url);
    const body = await response.json();
    this.throwIfError(response, body);
    return ((body as { data?: InsightDaMidiaNaMeta[] }).data ?? []) as InsightDaMidiaNaMeta[];
  }

  /**
   * Os Insights da Página, várias métricas numa chamada.
   *
   * Sem seguir `paging.next`: nos Insights ele aponta para a janela seguinte
   * no tempo, e seguir andaria para o futuro. Quem chama pede a janela certa,
   * de no máximo 90 dias, que é o teto da Meta.
   */
  async getInsightsDaPagina(
    paginaId: string,
    tokenDaPagina: string,
    metricas: string[],
    periodo: "day" | "week" | "days_28",
    desde: string,
    ate: string,
  ): Promise<MetaInsightDaPagina[]> {
    const url = this.buildUrl(`/${paginaId}/insights`, tokenDaPagina, {
      metric: metricas.join(","),
      period: periodo,
      since: desde,
      until: ate,
    });
    const response = await fetch(url);
    const body = await response.json();
    this.throwIfError(response, body);
    return ((body as { data?: MetaInsightDaPagina[] }).data ?? []) as MetaInsightDaPagina[];
  }

  /**
   * Sends one event to the Conversions API (`POST /{pixel_id}/events`) —
   * used for Lead/QualifiedLead/Purchase (Fase 7), never for ads reporting.
   * Same error envelope as the rest of the Graph API, so it reuses the same
   * `MetaApiError` parsing/classification (token expired, rate limited).
   */
  /**
   * A saúde da conta, direto do objeto da conta de anúncios.
   *
   * Uma chamada só, sem paginação, porque é um objeto e não uma coleção.
   *
   * `spend_cap` e `amount_spent` andam em par e precisam ser pedidos juntos:
   * o teto sozinho não diz quanto falta, e o acumulado sozinho não diz contra
   * o quê. `balance` só existe em conta pré-paga e vem ausente nas outras,
   * que é diferente de vir zero.
   */
  async getAccountHealth(adAccountId: string, accessToken: string): Promise<MetaAccountHealth> {
    const url = this.buildUrl(`/${adAccountId}`, accessToken, {
      fields: "name,currency,account_status,spend_cap,amount_spent,balance",
    });
    const response = await fetch(url);
    const body = await response.json();
    this.throwIfError(response, body);
    return body as MetaAccountHealth;
  }

  /**
   * Escreve na conta: muda o status de uma campanha, conjunto ou anúncio.
   *
   * A Graph API usa `POST /{id}` para os três níveis, com o mesmo corpo. O
   * nível não muda a chamada, mas muda o alcance: pausar uma campanha derruba
   * tudo abaixo dela, e é por isso que quem chama precisa dizer o que está
   * fazendo em vez de mandar um id solto.
   *
   * Precisa de `ads_management` no token. Sem essa permissão a Meta devolve
   * código 200 (sem relação com HTTP 200), que `MetaApiError` preserva para a
   * camada acima conseguir dizer *qual* é o problema em vez de "falhou".
   */
  async atualizarStatus(
    externalId: string,
    accessToken: string,
    status: "ACTIVE" | "PAUSED",
  ): Promise<void> {
    await this.escreve(externalId, accessToken, { status });
  }

  /**
   * Muda o orçamento diário de um conjunto de anúncios.
   *
   * Em centavos, que é como a Meta trabalha para BRL: `daily_budget` vai na
   * menor unidade da moeda da conta. Mandar reais aqui multiplicaria o
   * orçamento do cliente por cem, e é literalmente o erro mais caro que este
   * arquivo pode cometer.
   *
   * Só no conjunto, e não na campanha: campanha com orçamento por campanha
   * (CBO) distribui sozinha entre os conjuntos, e escrever nos dois lugares
   * produz um estado que a Meta recusa ou ignora sem avisar.
   */
  async atualizarOrcamentoDiario(
    adSetExternalId: string,
    accessToken: string,
    centavos: number,
  ): Promise<void> {
    await this.escreve(adSetExternalId, accessToken, { daily_budget: String(centavos) });
  }

  private async escreve(
    externalId: string,
    accessToken: string,
    campos: Record<string, string>,
  ): Promise<void> {
    const response = await fetch(`${this.baseUrl}/${externalId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...campos, access_token: accessToken }),
    });
    const body = await response.json();
    this.throwIfError(response, body);

    /*
      A Meta responde `{"success": true}` e, em alguns objetos, só o id. Um
      corpo sem nenhum dos dois, com HTTP 200, é ambíguo demais para ser
      tratado como sucesso: quem chama vai gravar "aplicado" no histórico.
    */
    const confirmado = body as { success?: boolean; id?: string };
    if (confirmado.success === false) {
      throw new MetaApiError(undefined, undefined, "A Meta recusou a alteração sem explicar o motivo.", 502);
    }
  }

  async sendConversionEvent(
    pixelId: string,
    accessToken: string,
    payload: MetaConversionEventPayload,
  ): Promise<MetaConversionsApiResponse> {
    const response = await fetch(`${this.baseUrl}/${pixelId}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: [payload], access_token: accessToken }),
    });
    const body = await response.json();
    this.throwIfError(response, body);
    return body as MetaConversionsApiResponse;
  }

  private buildUrl(path: string, accessToken: string, params: Record<string, string>): string {
    const url = new URL(`${this.baseUrl}${path}`);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
    url.searchParams.set("access_token", accessToken);
    return url.toString();
  }

  private async fetchAllPages<T>(firstUrl: string): Promise<T[]> {
    const results: T[] = [];
    let nextUrl: string | undefined = firstUrl;

    while (nextUrl) {
      const response: Response = await fetch(nextUrl);
      const body = await response.json();
      this.throwIfError(response, body);

      const page = body as MetaPagedResponse<T>;
      results.push(...page.data);
      nextUrl = page.paging?.next;
    }

    return results;
  }

  private throwIfError(response: Response, body: unknown): void {
    if (response.ok) return;
    const errorBody = body as MetaErrorResponse;
    throw new MetaApiError(
      errorBody.error?.code,
      errorBody.error?.error_subcode,
      errorBody.error?.message ?? `Meta API request failed with status ${response.status}`,
      response.status,
      // Só o bloqueio por excesso de pedidos traz estes cabeçalhos com espera;
      // nos outros erros eles vêm sem ela, ou nem vêm.
      segundosAteLiberar(response.headers),
    );
  }
}
