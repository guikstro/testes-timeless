"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import {
  ConsultaDaIa,
  MotivoDaIa,
  periodoCurto,
  textoDoMotivo,
} from "@/lib/ia";
import { EVENTO_DE_PERGUNTA } from "./pergunta-do-inicio";
import { Sky } from "@/components/sky/sky";
import { useSky } from "@/components/sky/sky-provider";
import { pergunteA } from "@/lib/sky/tipos";

interface Achado {
  tipo: "mensagem" | "lead" | "link";
  titulo: string;
  trecho: string;
  quando?: string;
  leadId?: string;
}

interface Resposta {
  pergunta: string;
  resposta: string | null;
  iaLigada: boolean;
  motivo: MotivoDaIa | null;
  /** Os números que a IA consultou, montados pela API e não pela IA. */
  consultas: ConsultaDaIa[];
  numeros: {
    leads7: number;
    leads30: number;
    qualificados30: number;
    clientes30: number;
  };
  achados: Achado[];
}

type Item = {
  pergunta: string;
  carregando: boolean;
  resposta?: Resposta;
  erro?: string;
};

const SUGESTOES = [
  "Quantas conversas de anúncio chegaram nos últimos 30 dias?",
  "Qual campanha mais investiu este mês?",
  "Quem falou em rescisão?",
];

const ROTULO: Record<Achado["tipo"], string> = {
  mensagem: "Mensagem",
  lead: "Contato",
  link: "Link",
};

/** Os trechos destacados pelo Postgres vêm entre « ». */
function Destacado({ texto }: { texto: string }) {
  const partes = texto.split(/(«[^»]*»)/g);
  return (
    <>
      {partes.map((p, i) =>
        p.startsWith("«") ? (
          <mark key={i} className="rounded bg-accent/15 px-0.5 text-ink">
            {p.slice(1, -1)}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

/**
 * A barra de perguntas, estilo ChatGPT: abre com ⌘K / Ctrl+K ou pelo botão
 * da faixa do topo. A API busca nas conversas, leads e links da empresa e
 * mostra o que achou; a IA responde consultando só os números do painel.
 * Lembra as últimas trocas, então dá para perguntar "e no mês anterior?".
 */
export function BarraDePerguntas() {
  const { personalizacao } = useSky();
  const nome = personalizacao.nome || "Sky";
  const [aberta, setAberta] = useState(false);
  const [texto, setTexto] = useState("");
  const [itens, setItens] = useState<Item[]>([]);
  const campo = useRef<HTMLTextAreaElement>(null);
  const fim = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setAberta((a) => !a);
      }
      if (e.key === "Escape") setAberta(false);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  useEffect(() => {
    if (aberta) setTimeout(() => campo.current?.focus(), 30);
  }, [aberta]);

  // A pergunta escrita no centro do Início abre aqui, já perguntada.
  const perguntaAtual = useRef<(p: string) => Promise<void>>(async () => {});
  useEffect(() => {
    const ouvir = (e: Event) => {
      const texto = (e as CustomEvent<string>).detail;
      if (typeof texto !== "string") return;
      setAberta(true);
      void perguntaAtual.current(texto);
    };
    window.addEventListener(EVENTO_DE_PERGUNTA, ouvir);
    return () => window.removeEventListener(EVENTO_DE_PERGUNTA, ouvir);
  }, []);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [itens]);

  async function pergunta(p: string) {
    const pergunta = p.trim();
    if (pergunta.length < 2) return;
    setTexto("");
    const historico = itens
      .filter((it) => it.resposta?.resposta)
      .slice(-3)
      .flatMap((it) => [
        { papel: "pessoa" as const, texto: it.pergunta },
        { papel: "ia" as const, texto: it.resposta!.resposta! },
      ]);
    setItens((atual) => [...atual, { pergunta, carregando: true }]);
    const atualiza = (m: Partial<Item>) =>
      setItens((atual) =>
        atual.map((it, i) =>
          i === atual.length - 1 ? { ...it, ...m, carregando: false } : it,
        ),
      );
    try {
      const r = await fetch("/api/assistente/busca", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pergunta, historico }),
      });
      if (!r.ok) {
        atualiza({
          erro:
            r.status === 429
              ? "Muitas perguntas seguidas. Espere um minuto."
              : "Não deu para buscar agora.",
        });
        return;
      }
      atualiza({ resposta: (await r.json()) as Resposta });
    } catch {
      atualiza({ erro: "Sem conexão com o servidor." });
    }
  }

  perguntaAtual.current = pergunta;

  const envia = (e: FormEvent) => {
    e.preventDefault();
    void pergunta(texto);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setAberta(true)}
        className="mr-auto flex h-8 min-w-0 flex-1 max-w-xs items-center gap-2 rounded-full border border-line bg-panel/80 px-3 text-apoio text-ink-mute shadow-subtle transition hover:border-accent/40 hover:text-ink"
        aria-label={pergunteA(nome)}
      >
        <Sky tamanho={20} />
        <span className="truncate sm:hidden">{nome}</span>
        <span className="hidden truncate sm:inline">{pergunteA(nome)}</span>
        <kbd className="ml-auto hidden rounded border border-line px-1.5 text-rotulo sm:inline">
          ⌘K
        </kbd>
      </button>

      {aberta ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-ink/30 p-3 pt-[8vh] backdrop-blur-sm"
          onMouseDown={(e) => e.target === e.currentTarget && setAberta(false)}
          role="dialog"
          aria-modal="true"
          aria-label={pergunteA(nome)}
        >
          <div className="flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-line bg-canvas shadow-card">
            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {itens.length === 0 ? (
                <div className="space-y-3 py-4 text-center">
                  <Sky tamanho={64} className="mx-auto" />
                  <p className="text-lg font-semibold text-ink">
                    {pergunteA(nome)}
                  </p>
                  <p className="text-apoio text-ink-mute">
                    {nome} responde com os números do painel e mostra o que
                    encontrar nas conversas, nos contatos e nos links.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    {SUGESTOES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => void pergunta(s)}
                        className="rounded-full border border-line px-3 py-1.5 text-apoio text-ink-mute hover:border-accent/40 hover:text-ink"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {itens.map((it, i) => (
                <div key={i} className="space-y-3">
                  <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-accent px-4 py-2 text-apoio text-white">
                    {it.pergunta}
                  </p>
                  <div className="flex gap-3">
                    <Sky
                      tamanho={30}
                      falando={it.carregando}
                      className="-mt-1"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="mb-1 text-rotulo font-semibold text-ink-soft">
                        {nome}
                      </p>
                      {it.carregando ? (
                        <p className="text-apoio text-ink-mute">
                          Consultando os números…
                        </p>
                      ) : it.erro ? (
                        <p className="text-apoio text-danger">{it.erro}</p>
                      ) : it.resposta ? (
                        <RespostaDaBusca
                          r={it.resposta}
                          fechar={() => setAberta(false)}
                        />
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={fim} />
            </div>

            <form onSubmit={envia} className="border-t border-line p-3">
              <div className="flex items-end gap-2 rounded-2xl border border-line bg-panel px-3 py-2 focus-within:border-accent/50">
                <textarea
                  ref={campo}
                  rows={1}
                  value={texto}
                  maxLength={300}
                  onChange={(e) => setTexto(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void pergunta(texto);
                    }
                  }}
                  placeholder={`${pergunteA(nome)}. Ex.: quem pediu atendimento sobre gestante?`}
                  className="max-h-32 flex-1 resize-none bg-transparent py-1 text-apoio text-ink outline-none placeholder:text-ink-mute"
                  aria-label="Sua pergunta"
                />
                <button
                  type="submit"
                  disabled={texto.trim().length < 2}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-white transition disabled:opacity-30"
                  aria-label="Perguntar"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    aria-hidden
                  >
                    <path d="M12 19V5M5 12l7-7 7 7" />
                  </svg>
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}

function RespostaDaBusca({ r, fechar }: { r: Resposta; fechar: () => void }) {
  return (
    <div className="space-y-3">
      {r.resposta ? (
        <p className="whitespace-pre-line text-apoio leading-relaxed text-ink">
          {r.resposta}
        </p>
      ) : (
        <p className="text-apoio text-ink">
          Nos últimos 7 dias chegaram <b>{r.numeros.leads7}</b> contatos; em 30
          dias, <b>{r.numeros.leads30}</b> ({r.numeros.qualificados30}{" "}
          qualificados, {r.numeros.clientes30} clientes).
          {r.achados.length
            ? " Veja o que encontrei:"
            : " Não achei nada com esses termos."}
        </p>
      )}

      {r.consultas?.length ? (
        <NumerosConsultados consultas={r.consultas} />
      ) : null}

      {r.achados.length ? (
        <ul className="space-y-1.5">
          {r.achados.slice(0, 10).map((a, i) => {
            const corpo = (
              <>
                <span className="flex items-center gap-2 text-rotulo text-ink-mute">
                  <span className="rounded bg-line/70 px-1.5">
                    {ROTULO[a.tipo]}
                  </span>
                  <span className="font-medium text-ink">{a.titulo}</span>
                  {a.quando ? (
                    <span>· {a.quando.split("-").reverse().join("/")}</span>
                  ) : null}
                </span>
                <span className="mt-0.5 block text-apoio text-ink-mute">
                  <Destacado texto={a.trecho} />
                </span>
              </>
            );
            return (
              <li key={i}>
                {a.leadId ? (
                  <Link
                    href={`/vendas/contato/${a.leadId}`}
                    onClick={fechar}
                    className="block rounded-xl border border-line px-3 py-2 hover:border-accent/40"
                  >
                    {corpo}
                  </Link>
                ) : (
                  <div className="rounded-xl border border-line px-3 py-2">
                    {corpo}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}

      {r.motivo ? (
        <p className="text-rotulo text-ink-mute">{textoDoMotivo(r.motivo)}</p>
      ) : null}
    </div>
  );
}

/** O que a IA consultou para responder, para quem quiser conferir. */
function NumerosConsultados({ consultas }: { consultas: ConsultaDaIa[] }) {
  return (
    <details className="group rounded-xl border border-line bg-panel">
      <summary className="cursor-pointer list-none px-3 py-2 text-rotulo font-medium text-ink-mute hover:text-ink">
        Números consultados ({consultas.length})
      </summary>
      <div className="space-y-3 border-t border-line px-3 py-2.5">
        {consultas.map((c, i) => (
          <div key={i}>
            <p className="text-rotulo font-medium text-ink">
              {c.titulo}
              {c.periodo ? (
                <span className="font-normal text-ink-mute">
                  {" "}
                  · {periodoCurto(c.periodo)}
                </span>
              ) : null}
            </p>
            {c.linhas.length ? (
              <dl className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-0.5 text-rotulo">
                {c.linhas.slice(0, 15).map((l, j) => (
                  <div key={j} className="contents">
                    <dt className="truncate text-ink-mute">{l.rotulo}</dt>
                    <dd className="text-right tabular-nums text-ink">
                      {l.valor}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-1 text-rotulo text-ink-mute">Nada no período.</p>
            )}
          </div>
        ))}
      </div>
    </details>
  );
}
