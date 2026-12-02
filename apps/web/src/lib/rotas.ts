/**
 * As rotas de antes da Fase 2 (13 abas) e as de agora (5 áreas).
 *
 * O `next.config.ts` redireciona quem chega por um caminho antigo, e usa esta
 * mesma lista. Ela também serve para o código que ainda pergunta por um
 * caminho antigo: a permissão e o foco olham sempre o caminho de agora.
 */

/** Antiga → nova. O que vem depois do prefixo é mantido (`/links/abc` → `/anuncios/links/abc`). */
export const ROTAS_ANTIGAS: { antiga: string; nova: string }[] = [
  { antiga: "/dashboard/meu-painel", nova: "/dashboard" },
  { antiga: "/leads", nova: "/vendas/contato" },
  { antiga: "/conversas", nova: "/vendas/conversas" },
  { antiga: "/campanhas", nova: "/anuncios" },
  { antiga: "/verba", nova: "/anuncios/verba" },
  { antiga: "/links", nova: "/anuncios/links" },
  { antiga: "/instagram", nova: "/conteudo" },
  { antiga: "/integrations", nova: "/ajustes/conexoes" },
  { antiga: "/settings", nova: "/ajustes" },
  { antiga: "/notifications", nova: "/ajustes/notificacoes" },
];

export const dentroDe = (caminho: string, base: string) => caminho === base || caminho.startsWith(`${base}/`);

export interface Redirecionamento {
  source: string;
  destination: string;
  permanent: boolean;
}

/**
 * Os redirects do `next.config.ts`. Temporários (307) de propósito: um 308
 * fica no cache do navegador, e voltar atrás numa rota deixaria de funcionar
 * para quem já passou por ela. A query vai junto sozinha, então o período
 * (`?periodo`, `?de&ate`) e as abas (`?aba=`) continuam valendo.
 */
export function redirecionamentos(): Redirecionamento[] {
  return ROTAS_ANTIGAS.flatMap(({ antiga, nova }): Redirecionamento[] => {
    if (antiga === "/dashboard/meu-painel") {
      return [{ source: antiga, destination: "/dashboard?personalizar=1", permanent: false }];
    }
    // O quadro ia para /leads; um contato, para /leads/<id>.
    const raiz = antiga === "/leads" ? "/vendas" : nova;
    return [
      { source: antiga, destination: raiz, permanent: false },
      { source: `${antiga}/:caminho*`, destination: `${nova}/:caminho*`, permanent: false },
    ];
  });
}

/** O caminho de agora para um caminho qualquer, antigo ou novo. */
export function caminhoAtual(caminho: string): string {
  // O quadro de leads era `/leads`; um lead era `/leads/<id>`.
  if (caminho === "/leads") return "/vendas";
  for (const { antiga, nova } of ROTAS_ANTIGAS) {
    if (dentroDe(caminho, antiga)) return nova + caminho.slice(antiga.length);
  }
  return caminho;
}
