import { podeVer } from "./areas";
import { Foco, focoMostra, temLeads } from "./foco";

/**
 * O menu do cliente em cinco áreas, cada uma com as suas visões por dentro.
 *
 * O menu responde "o que eu quero ver" (Início, Vendas, Anúncios, Conteúdo,
 * Ajustes) e as abas respondem "de que jeito". Os endereços antigos
 * redirecionam para os novos: nenhum link salvo ou favorito quebra.
 */
export interface AbaDaSecao {
  href: string;
  rotulo: string;
  /** Só aparece para a equipe Timeless dentro do cliente. */
  soDaEquipe?: boolean;
  /** Outros endereços que também acendem esta aba (visões da mesma tela). */
  tambem?: string[];
  /** Aba de uma tela com abas por endereço (`?aba=`): Ajustes. */
  aba?: string;
  /** A capacidade que a aba pede. A API decide; a tela só esconde. */
  precisa?: string;
  /** Só para quem trabalha com lead (horário de atendimento, gatilhos). */
  soComLeads?: boolean;
  /** Configuração da própria conta: some quando a equipe Timeless está dentro do cliente. */
  daConta?: boolean;
}

export interface Secao {
  chave: "inicio" | "vendas" | "anuncios" | "acompanhamento" | "conteudo" | "ajustes";
  rotulo: string;
  abas: AbaDaSecao[];
}

/*
  Fase 2: de 13 abas em 4 seções para 5 áreas. Cada visão de uma área tem o
  próprio endereço, e os endereços antigos redirecionam (`rotas.ts` e
  `next.config.ts`).
*/
export const SECOES: Secao[] = [
  {
    chave: "inicio",
    rotulo: "Início",
    abas: [
      { href: "/dashboard", rotulo: "Início" },
      { href: "/relatorio", rotulo: "Relatório", soDaEquipe: true },
    ],
  },
  {
    chave: "vendas",
    rotulo: "Vendas",
    abas: [
      // Fase 6C: de cinco abas para três. Lista vira visão do Kanban e as
      // vendas a confirmar ficam no filtro da tela de Vendas.
      { href: "/vendas/conversas", rotulo: "Conversas" },
      { href: "/vendas", rotulo: "Kanban" },
      { href: "/vendas/confirmadas", rotulo: "Vendas", tambem: ["/vendas/a-confirmar"] },
    ],
  },
  {
    chave: "anuncios",
    rotulo: "Anúncios",
    abas: [
      { href: "/anuncios", rotulo: "Campanhas e verba" },
      { href: "/anuncios/verba", rotulo: "Extrato da verba" },
      { href: "/anuncios/links", rotulo: "Links" },
    ],
  },
  {
    // Fase 6D: o que a Timeless fez, para o cliente acompanhar.
    chave: "acompanhamento",
    rotulo: "Acompanhamento",
    abas: [{ href: "/acompanhamento", rotulo: "Acompanhamento" }],
  },
  {
    chave: "conteudo",
    rotulo: "Conteúdo",
    abas: [{ href: "/conteudo", rotulo: "Instagram" }],
  },
  {
    chave: "ajustes",
    rotulo: "Ajustes",
    abas: [
      // Um nível só de abas: antes "Negócio e equipe" escondia outras sete.
      { href: "/ajustes/conexoes", rotulo: "Conexões" },
      { href: "/ajustes", aba: "operacao", rotulo: "Operação", precisa: "settings.read", soComLeads: true },
      { href: "/ajustes", aba: "negocio", rotulo: "Negócio", precisa: "settings.read" },
      { href: "/ajustes", aba: "equipe", rotulo: "Equipe", precisa: "member.read", daConta: true },
      { href: "/ajustes", aba: "aparencia", rotulo: "Marca", precisa: "settings.manage", daConta: true },
      { href: "/ajustes/notificacoes", rotulo: "Notificações" },
      { href: "/ajustes", aba: "perfil", rotulo: "Seu perfil", daConta: true },
      { href: "/ajustes", aba: "seguranca", rotulo: "Segurança", daConta: true },
      { href: "/ajustes", aba: "auditoria", rotulo: "Auditoria", precisa: "audit.read" },
    ],
  },
];

export interface Acesso {
  areas: string[] | null;
  foco: Foco;
  impersonating: boolean;
  /** A aba Instagram depende da Meta: sem ela em uso, a aba sai do menu. */
  metaEmUso?: boolean;
  /** Papel Cliente: só acompanha, sem Ajustes. */
  soAcompanha?: boolean;
  /** O que a pessoa pode fazer. Sem a lista, nenhuma aba é escondida por capacidade. */
  capacidades?: string[];
}

const casa = (caminho: string, href: string) => caminho === href || caminho.startsWith(`${href}/`);

/** As abas que esta pessoa pode abrir dentro da seção. */
export function abasVisiveis(secao: Secao, acesso: Acesso): AbaDaSecao[] {
  return secao.abas.filter(
    (aba) =>
      podeVer(acesso.areas, aba.href) &&
      focoMostra(acesso.foco, aba.href) &&
      (!aba.soDaEquipe || acesso.impersonating) &&
      (aba.href !== "/conteudo" || Boolean(acesso.metaEmUso)) &&
      !(acesso.soAcompanha && aba.href.startsWith("/ajustes")) &&
      (!aba.precisa || !acesso.capacidades || acesso.capacidades.includes(aba.precisa)) &&
      (!aba.soComLeads || temLeads(acesso.foco)) &&
      !(aba.daConta && acesso.impersonating),
  );
}

/** A aba do caminho atual. A mais específica vence: /vendas/conversas não é o Kanban. */
export function abaAtual(caminho: string, abas: AbaDaSecao[], abaDaBusca?: string | null): AbaDaSecao | null {
  // Abas por endereço (`?aba=`): vale a do endereço; sem ela, a primeira da tela.
  const porEndereco = abas.filter((aba) => aba.aba && aba.href === caminho);
  if (porEndereco.length) return porEndereco.find((aba) => aba.aba === abaDaBusca) ?? porEndereco[0];
  const candidatas = abas.flatMap((aba) =>
    [aba.href, ...(aba.tambem ?? [])].filter((href) => casa(caminho, href)).map((href) => ({ aba, tamanho: href.length })),
  );
  return candidatas.sort((a, b) => b.tamanho - a.tamanho)[0]?.aba ?? null;
}

/** A seção em que o caminho mora, ou null fora delas (notificações, por exemplo). */
export function secaoDoCaminho(caminho: string): Secao | null {
  return SECOES.find((secao) => secao.abas.some((aba) => casa(caminho, aba.href))) ?? null;
}
