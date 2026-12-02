import { podeVer } from "./areas";
import { Foco, focoMostra } from "./foco";

/**
 * O menu do cliente em quatro seções, cada uma com abas por dentro.
 *
 * Eram dez itens no menu, e vários respondiam a mesma pergunta em telas
 * diferentes (Resumo, Meu painel e Relatório; Conversas, Leads e Vendas;
 * Links, Campanhas e Verba). Agora o menu responde "o que eu quero ver" e as
 * abas respondem "de que jeito". As rotas continuam as mesmas: nenhum link
 * salvo ou favorito quebra.
 */
export interface AbaDaSecao {
  href: string;
  rotulo: string;
  /** Só aparece para a equipe Timeless dentro do cliente. */
  soDaEquipe?: boolean;
}

export interface Secao {
  chave: "visao" | "contatos" | "origens" | "configuracoes";
  rotulo: string;
  abas: AbaDaSecao[];
}

export const SECOES: Secao[] = [
  {
    chave: "visao",
    rotulo: "Visão geral",
    abas: [
      { href: "/dashboard", rotulo: "Resumo" },
      { href: "/dashboard/meu-painel", rotulo: "Meu painel" },
      { href: "/relatorio", rotulo: "Relatório", soDaEquipe: true },
    ],
  },
  {
    chave: "contatos",
    rotulo: "Contatos",
    abas: [
      { href: "/leads", rotulo: "Funil" },
      { href: "/conversas", rotulo: "Conversas" },
      { href: "/vendas", rotulo: "Vendas" },
    ],
  },
  {
    chave: "origens",
    rotulo: "Origens",
    abas: [
      { href: "/links", rotulo: "Links rastreáveis" },
      { href: "/instagram", rotulo: "Instagram" },
      { href: "/campanhas", rotulo: "Campanhas" },
      { href: "/verba", rotulo: "Verba do mês" },
    ],
  },
  {
    chave: "configuracoes",
    rotulo: "Configurações",
    abas: [
      { href: "/integrations", rotulo: "Integrações" },
      { href: "/settings", rotulo: "Conta e equipe" },
    ],
  },
];

export interface Acesso {
  areas: string[] | null;
  foco: Foco;
  impersonating: boolean;
  /** A aba Instagram depende da Meta: sem ela em uso, a aba sai do menu. */
  metaEmUso?: boolean;
}

const casa = (caminho: string, href: string) => caminho === href || caminho.startsWith(`${href}/`);

/** As abas que esta pessoa pode abrir dentro da seção. */
export function abasVisiveis(secao: Secao, acesso: Acesso): AbaDaSecao[] {
  return secao.abas.filter(
    (aba) =>
      podeVer(acesso.areas, aba.href) &&
      focoMostra(acesso.foco, aba.href) &&
      (!aba.soDaEquipe || acesso.impersonating) &&
      (aba.href !== "/instagram" || Boolean(acesso.metaEmUso)),
  );
}

/** A aba do caminho atual. A mais específica vence: /dashboard/meu-painel não é Resumo. */
export function abaAtual(caminho: string, abas: AbaDaSecao[]): AbaDaSecao | null {
  return (
    abas
      .filter((aba) => casa(caminho, aba.href))
      .sort((a, b) => b.href.length - a.href.length)[0] ?? null
  );
}

/** A seção em que o caminho mora, ou null fora delas (notificações, por exemplo). */
export function secaoDoCaminho(caminho: string): Secao | null {
  return SECOES.find((secao) => secao.abas.some((aba) => casa(caminho, aba.href))) ?? null;
}
