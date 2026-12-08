"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Acesso, abaAtual, abasVisiveis, secaoDoCaminho } from "@/lib/secoes";

/**
 * As abas no topo de cada seção do menu.
 *
 * Mora no layout, e não em cada página, para que todas as telas da mesma
 * seção mostrem exatamente as mesmas abas no mesmo lugar. Com uma aba só não
 * aparece: abas que não dão escolha só ocupam espaço.
 */
export function AbasDaSecao({ acesso, comRespiro }: { acesso: Acesso; comRespiro: boolean }) {
  const caminho = usePathname();
  const busca = useSearchParams();
  const secao = secaoDoCaminho(caminho);
  if (!secao) return null;
  const abas = abasVisiveis(secao, acesso);
  if (abas.length < 2) return null;
  const atual = abaAtual(caminho, abas, busca.get("aba"));

  return (
    <nav
      aria-label={`Seções de ${secao.rotulo}`}
      data-imprimir="esconder"
      className={`flex gap-1 overflow-x-auto border-b border-line ${comRespiro ? "mb-6 w-full max-w-7xl" : "px-4 sm:px-6"}`}
    >
      {abas.map((aba) => {
        const ativa = aba === atual;
        const destino = aba.aba ? `${aba.href}?aba=${aba.aba}` : aba.href;
        return (
          <Link
            key={destino}
            href={destino}
            aria-current={ativa ? "page" : undefined}
            className={`focus-ring relative -mb-px shrink-0 rounded-t-lg px-3.5 py-2.5 text-corpo font-medium transition-colors duration-200 ease-soft ${
              ativa ? "text-ink" : "text-ink-mute hover:text-ink-soft"
            }`}
          >
            {aba.rotulo}
            {ativa ? <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-accent" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}
