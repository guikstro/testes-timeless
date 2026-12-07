import { Foco, focoMostra } from "./foco";
import { caminhoAtual, dentroDe } from "./rotas";

/**
 * As áreas de permissão do cliente. As chaves são as mesmas da API
 * (`areas.decorator.ts`), que é quem de fato confere o acesso; o `href` é a
 * tela de cada uma nas 5 áreas do menu.
 *
 * A ordem é a de `telaInicial`: a primeira que a pessoa pode abrir é onde ela
 * cai ao entrar.
 */
export const AREAS = [
  { chave: "dashboard", rotulo: "Início", href: "/dashboard" },
  { chave: "leads", rotulo: "Vendas", href: "/vendas" },
  { chave: "conversas", rotulo: "Conversas", href: "/vendas/conversas" },
  { chave: "campanhas", rotulo: "Campanhas", href: "/anuncios" },
  { chave: "verba", rotulo: "Verba", href: "/anuncios/verba" },
  { chave: "links", rotulo: "Links", href: "/anuncios/links" },
  { chave: "integracoes", rotulo: "Conexões", href: "/ajustes/conexoes" },
  { chave: "relatorio", rotulo: "Relatório", href: "/relatorio" },
  { chave: "acompanhamento", rotulo: "Acompanhamento", href: "/acompanhamento" },
  { chave: "configuracoes", rotulo: "Ajustes", href: "/ajustes" },
] as const;

export type Area = (typeof AREAS)[number]["chave"];

/**
 * De que áreas da API o caminho depende; basta uma delas. Lista vazia é tela
 * que abre para todos: Ajustes (é lá que a pessoa troca a própria senha),
 * notificações e o que não é área.
 */
export function areasDoCaminho(caminho: string): string[] {
  const c = caminhoAtual(caminho);
  if (dentroDe(c, "/vendas/conversas")) return ["conversas"];
  // A lista de vendas é o que o papel Cliente vê de Vendas ("vendas" só existe para ele).
  if (dentroDe(c, "/vendas/confirmadas") || dentroDe(c, "/vendas/a-confirmar")) return ["leads", "vendas"];
  if (dentroDe(c, "/acompanhamento")) return ["acompanhamento"];
  if (dentroDe(c, "/vendas")) return ["leads"];
  if (dentroDe(c, "/anuncios/verba")) return ["verba"];
  if (dentroDe(c, "/anuncios/links")) return ["links"];
  // Campanhas e verba dividem a mesma tela: quem vê uma delas entra.
  if (dentroDe(c, "/anuncios")) return ["campanhas", "verba"];
  // O Instagram mostra números da conta da Meta: quem vê campanhas vê o Conteúdo.
  if (dentroDe(c, "/conteudo")) return ["campanhas"];
  if (dentroDe(c, "/ajustes/conexoes")) return ["integracoes"];
  if (dentroDe(c, "/dashboard")) return ["dashboard"];
  if (dentroDe(c, "/relatorio")) return ["relatorio"];
  return [];
}

/**
 * Se a pessoa pode abrir o caminho, incluindo o que fica dentro de uma área
 * (`/vendas/contato/123`, `/ajustes/conexoes/whatsapp`). `null` é sem limite
 * (dono, administrador, equipe Timeless). Aceita caminhos antigos também.
 */
export function podeVer(areas: string[] | null | undefined, caminho: string): boolean {
  if (!areas) return true;
  const precisa = areasDoCaminho(caminho);
  return precisa.length === 0 || precisa.some((area) => areas.includes(area));
}

/** A primeira tela que a pessoa pode abrir, e que o foco do cliente mostra, para onde ela vai ao entrar. */
export function telaInicial(areas: string[] | null | undefined, foco?: Foco | null): string {
  return AREAS.find((item) => podeVer(areas, item.href) && focoMostra(foco, item.href))?.href ?? "/ajustes";
}

export const rotuloDaArea = (chave: string) => AREAS.find((item) => item.chave === chave)?.rotulo ?? chave;
