export const ACCESS_TOKEN_COOKIE = "access_token";
export const REFRESH_TOKEN_COOKIE = "refresh_token";

/**
 * Guardam a sessão própria do operador da plataforma enquanto ele está
 * dentro de um cliente (Fase 9). Sem isso, "sair do cliente" exigiria login
 * de novo: os cookies principais foram sobrescritos pelos tokens da
 * organização visitada, e eles são httpOnly — o navegador não consegue
 * recuperá-los por conta própria.
 */
/**
 * O desafio do segundo fator, entre a senha e o código.
 *
 * Em cookie httpOnly e não na resposta: ele vale uma sessão inteira quando
 * trocado, e devolvê-lo ao JavaScript da página o exporia a qualquer script
 * que rodasse ali. A página só precisa saber que o código é necessário, não
 * qual é o desafio.
 */
export const MFA_CHALLENGE_COOKIE = "mfa_challenge";
/** Dois minutos, o mesmo prazo do token no servidor. */
export const MFA_CHALLENGE_MAX_AGE = 120;

/*
  A sessão da Timeless enquanto o operador visita um cliente. Gravado por
  `entrar-como` e devolvido por `api/auth/encerrar-visita`. O de acesso não
  é mais escrito; continua declarado para o logout apagar o de fluxos antigos.
*/
export const ADMIN_ACCESS_TOKEN_COOKIE = "admin_access_token";
export const ADMIN_REFRESH_TOKEN_COOKIE = "admin_refresh_token";

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export const ACCESS_TOKEN_MAX_AGE = 60 * 60; // 1 hora, igual ao token de acesso da API
export const REFRESH_TOKEN_MAX_AGE = 60 * 60 * 24 * 30; // 30 dias, igual à renovação da API

/**
 * Aparelho que passou pelo segundo fator nas últimas 24 h. Enviado no login
 * para a API dispensar o código; httpOnly, e só a API sabe conferi-lo.
 * Fica mesmo depois de sair: é "este navegador", não "esta sessão".
 */
export const MFA_CONFIAVEL_COOKIE = "mfa_confiavel";
export const MFA_CONFIAVEL_MAX_AGE = 60 * 60 * 24;
