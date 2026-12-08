/**
 * Regras puras do controle de campanhas do Google Ads.
 *
 * Separadas do serviço pelo mesmo motivo do controle da Meta: escrever na
 * conta move o dinheiro do cliente, e uma regra misturada com HTTP é uma regra
 * que ninguém consegue testar direito.
 */

/** O que este painel guarda (o vocabulário da Meta, que o resto do sistema usa). */
export type StatusNoPainel = "ACTIVE" | "PAUSED";

/** O que a API do Google Ads espera no campo `status` da campanha. */
export type StatusNoGoogle = "ENABLED" | "PAUSED";

export function statusParaOGoogle(status: StatusNoPainel): StatusNoGoogle {
  return status === "ACTIVE" ? "ENABLED" : "PAUSED";
}

export interface ConfiguracaoDoGoogleAds {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  /** A conta administradora (MCC) da Timeless, só dígitos. */
  loginCustomerId: string;
  /** Só enviado se existir: a versão atual da API não exige. */
  developerToken: string | null;
  versao: string;
}

/** Versão da API usada quando `GOOGLE_ADS_API_VERSAO` não está definida. */
export const VERSAO_PADRAO = "v26";

/**
 * Lê a configuração do ambiente. Nulo quando falta alguma peça: aí o controle
 * fica desligado e a tela diz isso, em vez de tentar e falhar no Google.
 */
export function configuracaoDoAmbiente(env: NodeJS.ProcessEnv): ConfiguracaoDoGoogleAds | null {
  const clientId = env.GOOGLE_ADS_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_ADS_CLIENT_SECRET?.trim();
  const refreshToken = env.GOOGLE_ADS_REFRESH_TOKEN?.trim();
  const loginCustomerId = soDigitos(env.GOOGLE_ADS_LOGIN_CUSTOMER_ID ?? "");
  if (!clientId || !clientSecret || !refreshToken || !loginCustomerId) return null;
  return {
    clientId,
    clientSecret,
    refreshToken,
    loginCustomerId,
    developerToken: env.GOOGLE_ADS_DEVELOPER_TOKEN?.trim() || null,
    versao: env.GOOGLE_ADS_API_VERSAO?.trim() || VERSAO_PADRAO,
  };
}

export function soDigitos(valor: string): string {
  return valor.replace(/\D/g, "");
}

/** O corpo do `campaigns:mutate` que muda só o status de uma campanha. */
export function corpoDaMudancaDeStatus(customerId: string, campanhaId: string, status: StatusNoGoogle) {
  return {
    operations: [
      {
        update: { resourceName: `customers/${soDigitos(customerId)}/campaigns/${soDigitos(campanhaId)}`, status },
        updateMask: "status",
      },
    ],
  };
}

export type MotivoDaRecusa = "CONTA_NAO_VINCULADA" | "ACESSO_EXPIRADO" | "DEVELOPER_TOKEN" | "OUTRO";

/**
 * Traduz a resposta de erro do Google para um motivo com conserto conhecido.
 *
 * O caso mais comum é a conta do cliente ainda não estar vinculada à conta
 * administradora da Timeless: o Google responde "sem permissão", e a pessoa
 * precisa saber que o conserto é o vínculo, não a senha.
 */
export function motivoDaRecusa(status: number, corpo: unknown): MotivoDaRecusa {
  const texto = JSON.stringify(corpo ?? "");
  if (/invalid_grant|UNAUTHENTICATED|OAUTH_TOKEN/i.test(texto)) return "ACESSO_EXPIRADO";
  if (/DEVELOPER_TOKEN/i.test(texto)) return "DEVELOPER_TOKEN";
  if (
    status === 403 ||
    /USER_PERMISSION_DENIED|CUSTOMER_NOT_ENABLED|NOT_ADS_USER|CUSTOMER_NOT_FOUND|PERMISSION_DENIED/i.test(texto)
  ) {
    return "CONTA_NAO_VINCULADA";
  }
  return "OUTRO";
}

/** A primeira mensagem legível que o Google devolveu, para o caso sem tradução. */
export function mensagemDoGoogle(corpo: unknown): string {
  const erro = (corpo as { error?: { message?: unknown; details?: unknown } } | null)?.error;
  const detalhes = Array.isArray(erro?.details) ? erro.details : [];
  for (const detalhe of detalhes) {
    const erros = (detalhe as { errors?: { message?: unknown }[] }).errors;
    const primeira = Array.isArray(erros) ? erros[0]?.message : undefined;
    if (typeof primeira === "string" && primeira) return primeira;
  }
  if (typeof erro?.message === "string" && erro.message) return erro.message;
  const descricao = (corpo as { error_description?: unknown } | null)?.error_description;
  return typeof descricao === "string" && descricao ? descricao : "sem detalhes";
}

export function contaLegivel(customerId: string): string {
  const d = soDigitos(customerId);
  return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : customerId;
}

/** O texto que a tela mostra para cada motivo. */
export function textoDaRecusa(motivo: MotivoDaRecusa, customerId: string, detalhe: string): string {
  switch (motivo) {
    case "CONTA_NAO_VINCULADA":
      return `A conta ${contaLegivel(customerId)} ainda não está vinculada à conta administradora da Timeless no Google Ads. Depois do vínculo aceito, a ação funciona.`;
    case "ACESSO_EXPIRADO":
      return "O acesso da Timeless ao Google Ads expirou. É preciso gerar um novo refresh token e atualizar no servidor.";
    case "DEVELOPER_TOKEN":
      return "O Google pediu um developer token para esta ação. É preciso configurar GOOGLE_ADS_DEVELOPER_TOKEN no servidor.";
    default:
      return `O Google recusou a alteração: ${detalhe}`;
  }
}
