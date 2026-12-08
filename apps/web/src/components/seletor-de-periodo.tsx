"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { GrupoDePilulas } from "@/components/ui/pill-group";
import { COOKIE_DO_PERIODO } from "@/lib/periodo-escolhido-nome";
import { OPCOES_DO_PERIODO, parametrosDoPeriodo, type PeriodoGlobal } from "@/lib/periodo-global-calculo";

/** Parâmetros que pertencem ao período e saem do endereço ao trocar. */
const DO_PERIODO = ["periodo", "de", "ate", "days", "compararDe", "compararAte"];

/**
 * O seletor de período de todas as abas. Troca o período no endereço,
 * mantendo os outros filtros da tela, e guarda a escolha no cookie para a
 * próxima aba abrir no mesmo período.
 */
export function SeletorDePeriodo({
  periodo,
  opcoes = OPCOES_DO_PERIODO,
  comPersonalizado = true,
  comTodos = false,
  todosAtivo = false,
}: {
  periodo: PeriodoGlobal;
  opcoes?: typeof OPCOES_DO_PERIODO;
  comPersonalizado?: boolean;
  /** Uma opção "Todos", sem período (o quadro do Funil inteiro). */
  comTodos?: boolean;
  todosAtivo?: boolean;
}) {
  const pathname = usePathname();
  const busca = useSearchParams();
  const router = useRouter();
  const [abrirPersonalizado, setAbrirPersonalizado] = useState(false);
  const [de, setDe] = useState(periodo.de);
  const [ate, setAte] = useState(periodo.ate);

  useEffect(() => {
    if (todosAtivo) return;
    document.cookie = `${COOKIE_DO_PERIODO}=${periodo.valorDoCookie}; path=/; max-age=${60 * 60 * 24 * 180}; samesite=lax`;
  }, [periodo.valorDoCookie, todosAtivo]);

  const hrefPara = (novos: Record<string, string>) => {
    const p = new URLSearchParams(busca.toString());
    DO_PERIODO.forEach((chave) => p.delete(chave));
    Object.entries(novos).forEach(([chave, valor]) => p.set(chave, valor));
    return `${pathname}?${p.toString()}`;
  };

  const aplicar = (evento: React.FormEvent) => {
    evento.preventDefault();
    if (!de || !ate || de > ate) return;
    setAbrirPersonalizado(false);
    router.push(hrefPara(parametrosDoPeriodo({ chave: "personalizado", de, ate })));
  };

  return (
    <div className="relative flex min-w-0 max-w-full flex-wrap items-center gap-2">
      <GrupoDePilulas
        ativo={todosAtivo ? "todos" : periodo.chave}
        opcoes={[
          ...opcoes.map((opcao) => ({
            chave: opcao.chave,
            rotulo: opcao.rotulo,
            href: hrefPara({ periodo: opcao.chave }),
          })),
          ...(comPersonalizado
            ? [
                {
                  chave: "personalizado",
                  rotulo: periodo.chave === "personalizado" ? periodo.rotulo : "Personalizado",
                  aoClicar: () => setAbrirPersonalizado((aberto) => !aberto),
                },
              ]
            : []),
          ...(comTodos ? [{ chave: "todos", rotulo: "Todos", href: hrefPara({ periodo: "todos" }) }] : []),
        ]}
      />
      {abrirPersonalizado ? (
        <form
          onSubmit={aplicar}
          className="absolute right-0 top-full z-20 mt-2 flex flex-wrap items-end gap-2 rounded-2xl border border-line bg-panel p-3 shadow-subtle"
        >
          <label className="flex flex-col gap-1 text-apoio text-ink-mute">
            De
            <input
              type="date"
              value={de}
              max={ate}
              onChange={(e) => setDe(e.target.value)}
              className="h-9 rounded-xl border border-line bg-panel px-2 text-corpo text-ink"
            />
          </label>
          <label className="flex flex-col gap-1 text-apoio text-ink-mute">
            Até
            <input
              type="date"
              value={ate}
              min={de}
              onChange={(e) => setAte(e.target.value)}
              className="h-9 rounded-xl border border-line bg-panel px-2 text-corpo text-ink"
            />
          </label>
          <button type="submit" className="focus-ring h-9 rounded-full bg-ink px-4 text-apoio font-medium text-canvas">
            Aplicar
          </button>
        </form>
      ) : null}
    </div>
  );
}
