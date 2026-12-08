"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";
import { OrgLogo } from "@/components/ui/logo";
import { Foco } from "@/lib/foco";
import { SECOES, Secao, abasVisiveis, secaoDoCaminho } from "@/lib/secoes";
import { LeaveClientButton, TrocarDeCliente } from "./impersonation-banner";
import { LogoutButton } from "./logout-button";

/**
 * Barra de navegação recolhida, que se abre ao passar o mouse.
 *
 * Três decisões que não são óbvias:
 *
 * 1. **Ela flutua sobre o conteúdo, não empurra.** O trilho reserva a largura
 *    dele para sempre no layout; só o painel aberto passa por cima. Se
 *    empurrasse, cada passada de mouse recalcularia a página inteira e os
 *    gráficos do dashboard pulariam do lugar.
 *
 * 2. **Passar o mouse não pode ser o único jeito de abrir.** Em telefone e
 *    tablet não existe hover, e quem navega por teclado nunca passa o mouse em
 *    nada. Por isso ela também abre no foco do teclado e tem um botão de
 *    fixar, que é o caminho de quem usa toque.
 *
 *    A abertura por teclado usa `:has(:focus-visible)`, e não `:focus-within`.
 *    A diferença não é cosmética: `:focus-within` também casa depois de um
 *    clique de mouse, porque clicar dá foco ao elemento — a barra ficava presa
 *    aberta ao tirar o mouse, até se clicar em outro lugar. `:focus-visible` é
 *    justamente o estado que o navegador reserva para foco por teclado.
 *
 * 3. **Recolhida, só sobram ícones** — então sem marcar a página atual a
 *    pessoa se perde. O destaque do item ativo deixa de ser enfeite e vira
 *    parte do que faz a barra funcionar.
 */

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  /** Começa um grupo novo no menu: ganha um respiro acima. */
  novoGrupo?: boolean;
  /** Item que representa uma seção inteira: fica ativo em qualquer aba dela. */
  secao?: Secao["chave"];
}

const ICON_PROPS = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className: "h-5 w-5 shrink-0",
  "aria-hidden": true,
};

const TODOS_OS_ITENS: NavItem[] = [
  { href: "/vendas", label: "Vendas e receita", icon: <svg {...ICON_PROPS}><path d="M4 4h16v16H4zM8 9h8M8 13h5M8 17h8" /></svg> },
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M3 13h4v8H3zM10 3h4v18h-4zM17 9h4v12h-4z" />
      </svg>
    ),
  },
  {
    href: "/dashboard/meu-painel",
    label: "Meu painel",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z" />
      </svg>
    ),
  },
  {
    href: "/conversas",
    label: "Conversas",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
  {
    href: "/leads",
    label: "Leads",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      </svg>
    ),
  },
  {
    href: "/campanhas",
    label: "Campanhas",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M4 10v4a1 1 0 0 0 1 1h3l6 4V5L8 9H5a1 1 0 0 0-1 1z" />
        <path d="M18 9a4 4 0 0 1 0 6" />
      </svg>
    ),
  },
  {
    href: "/verba",
    label: "Verba",
    // Carteira, e não cifrão: o cifrão diz "dinheiro" e serve para metade das
    // telas de qualquer produto. A carteira diz "o quanto você tem", que é a
    // pergunta desta.
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H18a1 1 0 0 1 1 1v2" />
        <path d="M3 7.5v9A2.5 2.5 0 0 0 5.5 19H19a1 1 0 0 0 1-1v-3" />
        <path d="M21 9.5h-4a2.5 2.5 0 0 0 0 5h4a1 1 0 0 0 1-1v-3a1 1 0 0 0-1-1z" />
      </svg>
    ),
  },
  {
    href: "/links",
    label: "Links",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
      </svg>
    ),
  },
  {
    href: "/integrations",
    label: "Integrações",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M9 3v4M15 3v4M4 7h16v5a8 8 0 0 1-16 0z" />
        <path d="M12 20v2" />
      </svg>
    ),
  },
  {
    href: "/relatorio",
    label: "Relatório",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M14 3v5h5M15 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
        <path d="M9 13h6M9 17h4" />
      </svg>
    ),
  },
  {
    href: "/settings",
    label: "Configurações",
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
  },
];

const NAV_ITEMS = TODOS_OS_ITENS;

/** O ícone de cada seção é o da tela principal dela. */
const ICONE_DA_SECAO: Record<Secao["chave"], string> = {
  inicio: "/dashboard",
  vendas: "/leads",
  anuncios: "/campanhas",
  acompanhamento: "/relatorio",
  conteudo: "/dashboard/meu-painel",
  ajustes: "/settings",
};

/** Quantos itens cabem na barra de baixo do celular; o resto vai para "Mais". */
const NA_BARRA_DO_CELULAR = 4;

const CHAVE_DO_MENU_FIXO = "timeless:menu-fixado";

/** A lista de clientes da equipe Timeless. Só aparece para operadores da plataforma. */
const ADMIN_ITEM: NavItem = {
  href: "/clientes",
  label: "Clientes",
  icon: (
    <svg {...ICON_PROPS}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  ),
};

const doCliente = (href: string) => NAV_ITEMS.find((item) => item.href === href)!;

/**
 * O menu da área da equipe Timeless: só o que é da plataforma. Dashboard,
 * conversas, leads e o resto são de cada cliente e aparecem ao entrar nele.
 */
const ITENS_DA_TIMELESS: NavItem[] = [
  { ...doCliente("/dashboard"), href: "/inicio", label: "Início" },
  ADMIN_ITEM,
  { ...doCliente("/relatorio"), href: "/relatorio-geral", label: "Relatórios" },
  {
    href: "/saude",
    label: "Saúde técnica",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
      </svg>
    ),
  },
  {
    href: "/equipe",
    label: "Equipe e sócios",
    novoGrupo: true,
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6" />
      </svg>
    ),
  },
  { ...doCliente("/settings"), href: "/ajustes", label: "Ajustes" },
];

/** O bloco com o nome da organização. Para a equipe Timeless, leva à lista de clientes. */
function Identidade({ href, className, children }: { href: string | null; className: string; children: ReactNode }) {
  return href ? (
    <Link href={href} title="Ver clientes" className={className}>
      {children}
    </Link>
  ) : (
    <div className={className}>{children}</div>
  );
}

/** Foto e nome de quem está usando, no pé do menu. Leva para Seu perfil. */
function QuemEsta({ usuario, label }: { usuario: { nome: string; avatarUrl?: string | null }; label: string }) {
  const iniciais = usuario.nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase())
    .join("");
  return (
    <Link
      href="/ajustes?aba=perfil"
      title={`${usuario.nome}: seu perfil`}
      className="focus-ring mt-1 flex items-center gap-3 rounded-xl border-t border-nav-line px-2 pb-1 pt-3 text-corpo text-nav-ink transition-colors hover:text-nav-ink"
    >
      {usuario.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={usuario.avatarUrl} alt="" className="h-7 w-7 shrink-0 rounded-full object-cover" />
      ) : (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-nav-soft text-apoio font-semibold text-nav-ink">
          {iniciais}
        </span>
      )}
      <span className={`min-w-0 ${label}`}>
        <span className="block truncate font-medium">{usuario.nome}</span>
        <span className="block text-apoio text-nav-ink-mute">Seu perfil</span>
      </span>
    </Link>
  );
}

function isActive(pathname: string, href: string, secao?: Secao["chave"]): boolean {
  if (secao) return secaoDoCaminho(pathname)?.chave === secao;
  // Prefixo, não igualdade: /leads/<id> continua marcando "Leads".
  // A verba do mês é uma aba de Campanhas, e marca Campanhas.
  // "Meu painel" mora dentro de /dashboard, mas tem item próprio.
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppNav({
  organizationName,
  logoUrl,
  showAdmin,
  socio = false,
  impersonating = false,
  areas = null,
  foco = "LEADS",
  metaEmUso = false,
  soAcompanha = false,
  usuario,
}: {
  organizationName: string;
  logoUrl?: string | null;
  showAdmin: boolean;
  /** Sócio da Timeless: só ele vê Equipe e sócios. */
  socio?: boolean;
  impersonating?: boolean;
  areas?: string[] | null;
  /** O foco do cliente: presença local tira do menu o que é de lead. */
  foco?: Foco;
  metaEmUso?: boolean;
  soAcompanha?: boolean;
  /** Quem está usando: aparece no pé do menu e leva para Seu perfil. */
  usuario?: { nome: string; avatarUrl?: string | null };
}) {
  const [pinned, setPinned] = useState(false);
  const pathname = usePathname();

  // Em tela grande o menu começa aberto, com os nomes à vista: só ícones
  // obrigavam a adivinhar o que era cada desenho. A escolha de cada pessoa
  // fica guardada neste navegador.
  useEffect(() => {
    let guardado: string | null = null;
    try {
      guardado = window.localStorage.getItem(CHAVE_DO_MENU_FIXO);
    } catch {
      // Navegação privada: vale o padrão pelo tamanho da tela.
    }
    setPinned(guardado === null ? window.matchMedia("(min-width: 1280px)").matches : guardado === "1");
  }, []);

  function alternaFixado() {
    setPinned((atual) => {
      try {
        window.localStorage.setItem(CHAVE_DO_MENU_FIXO, atual ? "0" : "1");
      } catch {
        // Sem onde guardar, vale só para esta visita.
      }
      return !atual;
    });
  }

  // O relatório é trabalho da equipe Timeless, que o monta e envia ao
  // cliente: aparece para ela dentro do cliente, e não para o cliente.
  const itensVisiveis = showAdmin
    ? ITENS_DA_TIMELESS.filter((item) => item.href !== "/equipe" || socio)
    : SECOES.flatMap((secao): NavItem[] => {
        // A seção leva à primeira aba que a pessoa pode abrir; sem nenhuma, some.
        const abas = abasVisiveis(secao, { areas, foco, impersonating, metaEmUso, soAcompanha });
        if (abas.length === 0) return [];
        const icone = NAV_ITEMS.find((item) => item.href === ICONE_DA_SECAO[secao.chave])!.icon;
        return [{ href: abas[0].href, label: secao.rotulo, icon: icone, secao: secao.chave }];
      });

  // Repetido em cada rótulo: some quando recolhida, sem tirar do fluxo, para
  // o texto não reposicionar durante a transição.
  const label =
    "min-w-0 truncate opacity-0 transition-opacity duration-150 group-hover:opacity-100 " +
    "group-has-[:focus-visible]:opacity-100 group-data-[pinned=true]:opacity-100";

  function renderItem(item: NavItem, extraClasses = "") {
    const externo = item.href.startsWith("http");
    const active = !externo && isActive(pathname, item.href, item.secao);

    if (externo) {
      return (
        <a
          key={item.href}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          title={item.label}
          className={`focus-ring group/item relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-corpo text-nav-ink-mute transition-all duration-200 ease-soft hover:bg-nav-soft hover:text-nav-ink active:scale-[0.98] ${extraClasses}`}
        >
          {item.icon}
          <span className={label}>{item.label}</span>
        </a>
      );
    }

    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        title={item.label}
        className={`focus-ring group/item relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-corpo transition-all duration-200 ease-soft active:scale-[0.98] ${
          active
            ? "bg-nav-soft font-medium text-nav-ink"
            : "text-nav-ink-mute hover:bg-nav-soft/70 hover:text-nav-ink"
        } ${extraClasses}`}
      >
        {/* Barra na borda esquerda marca a página atual mesmo recolhida, onde
            o rótulo não existe e só a cor do ícone não basta. */}
        {active ? (
          <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-brand" />
        ) : null}
        {item.icon}
        <span className={label}>{item.label}</span>
      </Link>
    );
  }

  return (
    /*
      O trilho reserva a largura no layout e o <aside> flutua sobre o conteúdo.
      Fixada, porém, o trilho cresce junto: flutuar é o certo para o passar do
      mouse, que é momentâneo, mas fixar e continuar cobrindo cento e setenta
      pixels de toda tela tira o sentido de fixar.
    */
    <>
    <div
      className={`hidden shrink-0 transition-[width] duration-300 ease-soft motion-reduce:transition-none md:block ${
        pinned ? "w-60" : "w-16"
      }`}
    >
      <aside
        data-pinned={pinned}
        /*
          Acima da faixa do topo, e não no mesmo nível.
          Expandida, a barra flutua sobre o conteúdo, e a faixa é irmã dela no
          mesmo z-30: como a faixa vem depois no DOM, o fundo e a borda dela
          passavam por cima e cortavam o nome da organização ao meio.

          A escala aqui é: 30 para a moldura fixa da tela, 40 para o que
          flutua sobre ela, 50 para o que precisa vencer tudo (avisos, gaveta
          de notificação, faixa de impersonação).
        */
        className="group fixed bottom-0 left-0 top-0 z-40 flex w-16 flex-col overflow-hidden border-r border-nav-line bg-nav px-3 py-5 transition-[width,box-shadow] duration-300 ease-soft hover:w-60 hover:shadow-lifted has-[:focus-visible]:w-60 data-[pinned=true]:w-60 data-[pinned=true]:shadow-none motion-reduce:transition-none"
      >
        {/*
          Segundo sinal: a identidade no topo do menu passa a ser a do cliente,
          com anel âmbar. É para cá que o olho vai quando a pergunta é "onde eu
          estou", então é aqui que a resposta precisa estar.
        */}
        <Identidade
          href={showAdmin ? "/inicio" : null}
          className="focus-ring mb-6 flex items-center gap-3 rounded-xl px-0.5"
        >
          <span className={impersonating ? "rounded-[14px] ring-2 ring-amber-500 ring-offset-2 ring-offset-nav" : undefined}>
            <OrgLogo name={organizationName} logoUrl={logoUrl} />
          </span>
          <span className={`min-w-0 ${label}`}>
            {impersonating ? (
              <span className="block text-apoio font-medium text-nav-ink-mute">
                Dentro do cliente
              </span>
            ) : null}
            <span className="block truncate font-display text-corpo font-semibold tracking-tight text-nav-ink">
              {organizationName}
            </span>
          </span>
        </Identidade>

        <nav className="flex flex-1 flex-col gap-1">{itensVisiveis.map((item, i) => renderItem(item, item.novoGrupo && i > 0 ? "mt-3" : ""))}</nav>

        <div className="flex flex-col gap-1 pt-2">
          <button
            type="button"
            onClick={alternaFixado}
            aria-pressed={pinned}
            title={pinned ? "Recolher o menu" : "Manter o menu aberto"}
            className="focus-ring flex items-center gap-3 rounded-xl px-3 py-2.5 text-corpo text-nav-ink-mute transition-all duration-200 ease-soft hover:bg-nav-soft hover:text-nav-ink active:scale-[0.98]"
          >
            <svg {...ICON_PROPS}>
              {pinned ? <path d="M15 6l-6 6 6 6M20 4v16" /> : <path d="M9 6l6 6-6 6M4 4v16" />}
            </svg>
            <span className={label}>{pinned ? "Recolher menu" : "Fixar menu"}</span>
          </button>

          {/* Terceiro sinal: a saída vive junto dos controles de sessão. */}
          {impersonating ? <TrocarDeCliente atual={organizationName} collapsedLabelClassName={label} /> : null}
          {impersonating ? <LeaveClientButton collapsedLabelClassName={label} /> : null}

          {usuario ? <QuemEsta usuario={usuario} label={label} /> : null}

          <div className="px-1 pt-1">
            <LogoutButton collapsedLabelClassName={label} />
          </div>
        </div>
      </aside>
    </div>

    <MenuDoCelular
      itens={itensVisiveis}
      pathname={pathname}
      impersonating={impersonating}
      organizationName={organizationName}
    />
    </>
  );
}

/**
 * No celular, o menu vai para baixo, onde o polegar alcança.
 *
 * A barra lateral ocupava uma faixa fixa de uma tela que já é estreita. Aqui
 * ficam os quatro destinos do dia a dia, e "Mais" abre o resto.
 */
function MenuDoCelular({
  itens,
  pathname,
  impersonating,
  organizationName,
}: {
  itens: NavItem[];
  pathname: string;
  impersonating: boolean;
  organizationName: string;
}) {
  const [aberto, setAberto] = useState(false);
  const principais = itens.slice(0, NA_BARRA_DO_CELULAR);
  const resto = itens.slice(NA_BARRA_DO_CELULAR);
  const restoAtivo = resto.some((item) => isActive(pathname, item.href, item.secao));

  useEffect(() => setAberto(false), [pathname]);

  return (
    <div className="md:hidden" data-imprimir="esconder">
      {aberto ? (
        <>
          <button
            type="button"
            aria-label="Fechar o menu"
            onClick={() => setAberto(false)}
            className="fixed inset-0 z-40 bg-ink/20"
          />
          <div className="fixed inset-x-3 bottom-[4.75rem] z-50 rounded-2xl border border-line bg-panel p-2 shadow-lifted">
            {resto.map((item) => {
              const ativo = isActive(pathname, item.href, item.secao);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={ativo ? "page" : undefined}
                  className={`focus-ring flex items-center gap-3 rounded-xl px-3 py-3 text-corpo ${
                    ativo ? "bg-brand-soft font-medium text-brand-ink" : "text-ink-soft"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-1 border-t border-line/70 px-1 pt-2">
              {impersonating ? <TrocarDeCliente atual={organizationName} /> : null}
              {impersonating ? <LeaveClientButton collapsedLabelClassName="" /> : null}
              <LogoutButton collapsedLabelClassName="" />
            </div>
          </div>
        </>
      ) : null}

      <nav
        aria-label="Menu"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line/70 bg-panel/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl"
      >
        {principais.map((item) => {
          const ativo = isActive(pathname, item.href, item.secao);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={ativo ? "page" : undefined}
              className={`focus-ring flex flex-1 flex-col items-center gap-0.5 py-2 text-[0.6875rem] ${
                ativo ? "font-medium text-brand-ink" : "text-ink-mute"
              }`}
            >
              {item.icon}
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}
        {resto.length > 0 ? (
          <button
            type="button"
            onClick={() => setAberto((atual) => !atual)}
            aria-expanded={aberto}
            className={`focus-ring flex flex-1 flex-col items-center gap-0.5 py-2 text-[0.6875rem] ${
              restoAtivo || aberto ? "font-medium text-brand-ink" : "text-ink-mute"
            }`}
          >
            <svg {...ICON_PROPS}>
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            Mais
          </button>
        ) : null}
      </nav>
    </div>
  );
}
