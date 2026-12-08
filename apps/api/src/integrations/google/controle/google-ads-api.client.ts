import { Injectable } from "@nestjs/common";
import {
  ConfiguracaoDoGoogleAds,
  configuracaoDoAmbiente,
  corpoDaMudancaDeStatus,
  mensagemDoGoogle,
  MotivoDaRecusa,
  motivoDaRecusa,
  StatusNoGoogle,
} from "./controle-do-google-ads";

/** Erro de uma chamada ao Google, já com o motivo traduzido. */
export class GoogleAdsApiError extends Error {
  constructor(
    readonly motivo: MotivoDaRecusa,
    readonly detalhe: string,
  ) {
    super(detalhe);
  }
}

/**
 * Cliente mínimo da API do Google Ads: só o que o painel usa hoje, que é
 * mudar o status de uma campanha.
 *
 * O acesso é da Timeless, não do cliente: um OAuth da conta da Timeless com
 * o cabeçalho `login-customer-id` da conta administradora. Por isso a conta do
 * cliente precisa estar vinculada a essa administradora.
 */
@Injectable()
export class GoogleAdsApiClient {
  private acesso: { token: string; validoAte: number } | null = null;

  /** Recalculado a cada chamada: trocar a variável no servidor não exige reinício do código. */
  configuracao(): ConfiguracaoDoGoogleAds | null {
    return configuracaoDoAmbiente(process.env);
  }

  async mudarStatusDaCampanha(customerId: string, campanhaId: string, status: StatusNoGoogle): Promise<void> {
    const config = this.exigeConfiguracao();
    const token = await this.tokenDeAcesso(config);
    const cabecalhos: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "login-customer-id": config.loginCustomerId,
    };
    if (config.developerToken) cabecalhos["developer-token"] = config.developerToken;

    const resposta = await fetch(
      `https://googleads.googleapis.com/${config.versao}/customers/${customerId}/campaigns:mutate`,
      {
        method: "POST",
        headers: cabecalhos,
        body: JSON.stringify(corpoDaMudancaDeStatus(customerId, campanhaId, status)),
        signal: AbortSignal.timeout(20_000),
      },
    );
    if (!resposta.ok) {
      const corpo = await resposta.json().catch(() => null);
      if (resposta.status === 401) this.acesso = null;
      throw new GoogleAdsApiError(motivoDaRecusa(resposta.status, corpo), mensagemDoGoogle(corpo));
    }
  }

  private exigeConfiguracao(): ConfiguracaoDoGoogleAds {
    const config = this.configuracao();
    if (!config) throw new GoogleAdsApiError("OUTRO", "controle do Google Ads não configurado no servidor");
    return config;
  }

  /** O token de acesso dura uma hora; guardado em memória até um minuto antes de vencer. */
  private async tokenDeAcesso(config: ConfiguracaoDoGoogleAds): Promise<string> {
    if (this.acesso && this.acesso.validoAte > Date.now()) return this.acesso.token;

    const resposta = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        refresh_token: config.refreshToken,
        grant_type: "refresh_token",
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const corpo = (await resposta.json().catch(() => null)) as { access_token?: string; expires_in?: number } | null;
    if (!resposta.ok || !corpo?.access_token) {
      throw new GoogleAdsApiError("ACESSO_EXPIRADO", mensagemDoGoogle(corpo));
    }
    this.acesso = {
      token: corpo.access_token,
      validoAte: Date.now() + Math.max(0, (corpo.expires_in ?? 3600) - 60) * 1000,
    };
    return corpo.access_token;
  }
}
