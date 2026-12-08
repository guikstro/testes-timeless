"use client";

import { useEffect, useRef, useState } from "react";
import { RotuloDaSecao } from "@/components/ui/rotulo-da-secao";
import { useToast } from "@/components/ui/toast";
import { ACESSORIOS, NOMES_DAS_CORES, OLHOS } from "@/lib/sky/desenho";
import {
  exemploComTratamento,
  maisPertoDeLiberar,
  nomeDaPeca,
  ORDEM,
  PADRAO_DA_SKY,
  pecaLivre,
  percentual,
  ROTULO_DO_TOM,
  type ConquistaDaSky,
  type ConquistasDaSky,
  type PersonalizacaoDaSky,
} from "@/lib/sky/tipos";
import { Sky } from "./sky";
import { useSky } from "./sky-provider";

type Campo = "cor" | "olhos" | "acessorio";

const NOMES: Record<Campo, Record<string, string>> = {
  cor: NOMES_DAS_CORES,
  olhos: Object.fromEntries(Object.entries(OLHOS).map(([k, v]) => [k, v.nome])),
  acessorio: Object.fromEntries(
    Object.entries(ACESSORIOS).map(([k, v]) => [k, v.nome]),
  ),
};

const COLUNAS: Record<Campo, string> = {
  cor: "grid-cols-3 sm:grid-cols-6",
  olhos: "grid-cols-5",
  acessorio: "grid-cols-4",
};
const TITULO: Record<Campo, string> = {
  cor: "Cor",
  olhos: "Olhos",
  acessorio: "Acessório",
};
const TONS: PersonalizacaoDaSky["tom"][] = [
  "direta",
  "equilibrada",
  "detalhada",
];
const NOME_DO_TOM: Record<PersonalizacaoDaSky["tom"], string> = {
  direta: "Direta",
  equilibrada: "Equilibrada",
  detalhada: "Detalhada",
};

/**
 * A gaveta "A sua Sky" (Fase 7B). Mostra as peças ganhas e as trancadas,
 * com cadeado e o caminho até cada uma: não há escolha livre nem sorteio,
 * as peças saem usando o painel. A personalização vale para a equipe inteira.
 */
export function GavetaDaSky({
  aberta,
  fecha,
}: {
  aberta: boolean;
  fecha: () => void;
}) {
  const { personalizacao, podeMudar, troca } = useSky();
  const { avisa } = useToast();
  const [rascunho, setRascunho] = useState<PersonalizacaoDaSky>(personalizacao);
  const [conquistas, setConquistas] = useState<ConquistasDaSky | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const painel = useRef<HTMLElement>(null);

  // Ao abrir: parte do que está salvo e lê o progresso de agora.
  useEffect(() => {
    if (!aberta) return;
    setRascunho(personalizacao);
    setErro(null);
    let vivo = true;
    fetch("/api/sky/conquistas")
      .then((r) => (r.ok ? (r.json() as Promise<ConquistasDaSky>) : null))
      .then((d) => vivo && d && setConquistas(d))
      .catch(() => vivo && setErro("Não deu para carregar as peças agora."));
    setTimeout(() => painel.current?.focus(), 30);
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && fecha();
    window.addEventListener("keydown", tecla);
    return () => {
      vivo = false;
      window.removeEventListener("keydown", tecla);
    };
    // Só na abertura: o rascunho não deve voltar ao salvo a cada troca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberta]);

  const lista = conquistas?.conquistas ?? null;
  const conquista = (chave: string) => lista?.find((c) => c.chave === chave);
  const muda = (parte: Partial<PersonalizacaoDaSky>) =>
    setRascunho((r) => ({ ...r, ...parte }));
  const bochechasLivres = pecaLivre("bochechas:sim", lista);

  async function salva() {
    setSalvando(true);
    setErro(null);
    try {
      const r = await fetch("/api/sky", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          cor: rascunho.cor,
          olhos: rascunho.olhos,
          acessorio: rascunho.acessorio,
          bochechas: rascunho.bochechas,
          nome: rascunho.nome,
          tom: rascunho.tom,
          tratamento: rascunho.tratamento,
          movimento: rascunho.movimento,
        }),
      });
      if (!r.ok) {
        setErro(
          r.status === 403
            ? "Uma das peças ainda não foi liberada, ou esta conta não pode trocar a Sky."
            : "Não deu para salvar agora. Tente de novo.",
        );
        return;
      }
      const { personalizacao: salva } = (await r.json()) as {
        personalizacao: PersonalizacaoDaSky;
      };
      troca(salva);
      avisa(`${salva.nome} foi salva para a equipe.`);
      fecha();
    } catch {
      setErro("Sem conexão com o servidor.");
    } finally {
      setSalvando(false);
    }
  }

  const total = conquistas?.total ?? 17;
  const feitas = conquistas?.liberadas ?? 0;

  return (
    <>
      <div
        aria-hidden
        onClick={fecha}
        className={`fixed inset-0 z-[60] bg-ink/40 backdrop-blur-sm transition-opacity duration-300 ${aberta ? "opacity-100" : "pointer-events-none opacity-0"}`}
      />
      <aside
        ref={painel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Personalizar a Sky"
        aria-hidden={!aberta}
        className={`fixed right-0 top-0 z-[61] h-full w-[440px] max-w-full overflow-y-auto border-l border-line bg-panel px-6 pb-10 pt-6 outline-none transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] ${aberta ? "translate-x-0" : "translate-x-full"}`}
      >
        {aberta ? (
          <>
            <button
              type="button"
              onClick={fecha}
              aria-label="Fechar"
              className="focus-ring absolute right-5 top-5 grid h-8 w-8 place-items-center rounded-lg border border-line text-ink-soft hover:text-ink"
            >
              <svg
                viewBox="0 0 16 16"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                aria-hidden
              >
                <path d="m4 4 8 8M12 4l-8 8" />
              </svg>
            </button>

            <RotuloDaSecao>Personalizar</RotuloDaSecao>
            <h2 className="mt-2.5 font-display text-2xl font-semibold tracking-tight text-ink">
              A sua Sky
            </h2>
            <p className="mb-5 mt-1 text-corpo text-ink-mute">
              A assistente que lê seus anúncios e conversas. Use as peças que
              ela já ganhou e escolha como ela responde. Vale para toda a equipe
              desta conta.
            </p>

            <div className="flex items-center gap-4 rounded-2xl border border-line bg-panel-soft/60 p-4">
              <Sky aparencia={rascunho} tamanho={112} />
              <div className="min-w-0">
                <b className="block truncate font-display text-xl font-semibold text-ink">
                  {rascunho.nome || "Sky"}
                </b>
                <span className="text-apoio text-ink-mute">
                  {ROTULO_DO_TOM[rascunho.tom]}
                </span>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-line bg-panel-soft/60 px-4 py-3.5">
              <div className="flex items-baseline justify-between text-apoio text-ink-mute">
                <b className="font-semibold text-ink">Coleção da Sky</b>
                <span>
                  {conquistas
                    ? `${feitas} de ${total} peças liberadas`
                    : "Carregando"}
                </span>
              </div>
              <Barra
                valor={percentual(feitas, total)}
                className="my-2.5 h-1.5"
              />
              <p className="text-apoio text-ink-mute">
                A Sky ganha peças conforme a equipe usa o painel. As mais perto
                de liberar:
              </p>
              <ul className="mt-1">
                {lista
                  ? maisPertoDeLiberar(lista).map((c) => (
                      <li
                        key={c.chave}
                        className="flex justify-between gap-4 border-t border-line/70 py-2 text-apoio first:border-t-0"
                      >
                        <div>
                          <b className="block font-semibold text-ink">
                            {nomeDaPeca(c.chave)}
                          </b>
                          <span className="text-ink-mute">{c.meta}</span>
                        </div>
                        <div className="min-w-[74px] whitespace-nowrap text-right tabular-nums text-ink-soft">
                          {c.feito} de {c.total}
                          <Barra
                            valor={percentual(c.feito, c.total)}
                            className="mt-1.5 h-[3px]"
                          />
                        </div>
                      </li>
                    ))
                  : null}
              </ul>
            </div>

            {(["cor", "olhos", "acessorio"] as Campo[]).map((campo) => (
              <fieldset key={campo} className="mt-6" disabled={!podeMudar}>
                <legend className="mb-2.5 text-apoio font-semibold text-ink-soft">
                  {TITULO[campo]}
                </legend>
                <div className={`grid gap-2 ${COLUNAS[campo]}`}>
                  {(ORDEM[campo] as string[]).map((k) => {
                    const chave = `${campo}:${k}`;
                    const livre = pecaLivre(chave, lista);
                    const q = conquista(chave);
                    const escolhida = rascunho[campo] === k;
                    return (
                      <Peca
                        key={k}
                        nome={NOMES[campo][k] ?? k}
                        livre={livre}
                        escolhida={escolhida}
                        conquista={q}
                        aparencia={{ ...rascunho, [campo]: k }}
                        aoEscolher={() =>
                          livre &&
                          muda({ [campo]: k } as Partial<PersonalizacaoDaSky>)
                        }
                      />
                    );
                  })}
                </div>
              </fieldset>
            ))}

            <Chave
              titulo="Bochechas"
              ajuda={
                bochechasLivres
                  ? "Um toque de cor no rosto."
                  : `Libera ao ${(conquista("bochechas:sim")?.meta ?? "responder um contato em menos de 1 minuto").toLowerCase()}.`
              }
              ligada={rascunho.bochechas}
              desabilitada={!podeMudar || !bochechasLivres}
              aoMudar={(v) => muda({ bochechas: v })}
            />

            <div className="mt-6">
              <label
                htmlFor="sky-nome"
                className="mb-2.5 block text-apoio font-semibold text-ink-soft"
              >
                Nome
              </label>
              <input
                id="sky-nome"
                maxLength={16}
                value={rascunho.nome}
                disabled={!podeMudar}
                onChange={(e) => muda({ nome: e.target.value })}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-corpo text-ink outline-none focus:border-accent/60 disabled:opacity-60"
              />
              <small className="mt-2 block text-apoio text-ink-mute">
                O nome aparece na caixa de pergunta e nas respostas.
              </small>
            </div>

            <div className="mt-6">
              <span className="mb-2.5 block text-apoio font-semibold text-ink-soft">
                Jeito de responder
              </span>
              <div
                className="flex gap-1 rounded-xl border border-line p-1"
                role="group"
                aria-label="Jeito de responder"
              >
                {TONS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    disabled={!podeMudar}
                    aria-pressed={rascunho.tom === t}
                    onClick={() => muda({ tom: t })}
                    className={`flex-1 rounded-lg px-2 py-2 text-apoio transition-colors ${rascunho.tom === t ? "bg-ink font-semibold text-canvas" : "text-ink-soft hover:text-ink"}`}
                  >
                    {NOME_DO_TOM[t]}
                  </button>
                ))}
              </div>
              <div className="mt-2.5 flex gap-2.5 rounded-xl border border-line/70 bg-canvas px-3.5 py-3 text-apoio leading-relaxed text-ink-soft">
                <Sky aparencia={rascunho} tamanho={28} className="-mt-1" />
                <span>
                  {exemploComTratamento(
                    rascunho.tom,
                    rascunho.tratamento.trim(),
                  )}
                </span>
              </div>
            </div>

            <div className="mt-6">
              <label
                htmlFor="sky-tratamento"
                className="mb-2.5 block text-apoio font-semibold text-ink-soft"
              >
                Como ela chama você
              </label>
              <input
                id="sky-tratamento"
                maxLength={40}
                value={rascunho.tratamento}
                disabled={!podeMudar}
                placeholder="Ex.: Dr. Quezado"
                onChange={(e) => muda({ tratamento: e.target.value })}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-corpo text-ink outline-none placeholder:text-ink-mute focus:border-accent/60 disabled:opacity-60"
              />
            </div>

            <Chave
              titulo="Movimento"
              ajuda="A Sky piscando e flutuando, e as peças da jornada do Início."
              ligada={rascunho.movimento}
              desabilitada={!podeMudar}
              aoMudar={(v) => muda({ movimento: v })}
            />

            {erro ? (
              <p
                role="alert"
                className="mt-5 flex items-center gap-2 text-apoio text-ink"
              >
                <span
                  aria-hidden
                  className="h-1.5 w-1.5 rounded-full bg-danger"
                />
                {erro}
              </p>
            ) : null}

            {podeMudar ? (
              <div className="mt-7 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => void salva()}
                  disabled={salvando}
                  className="focus-ring rounded-xl bg-ink px-4 py-2.5 text-corpo font-semibold text-canvas disabled:opacity-50"
                >
                  {salvando ? "Salvando" : "Salvar"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setRascunho((r) => ({
                      ...PADRAO_DA_SKY,
                      genero: r.genero,
                      voz: r.voz,
                    }))
                  }
                  className="focus-ring rounded-xl px-4 py-2.5 text-corpo text-ink-mute hover:text-ink"
                >
                  Voltar ao padrão
                </button>
              </div>
            ) : (
              <p className="mt-7 text-apoio text-ink-mute">
                Só quem muda os ajustes da conta troca a Sky.
              </p>
            )}
          </>
        ) : null}
      </aside>
    </>
  );
}

function Barra({
  valor,
  className = "",
}: {
  valor: number;
  className?: string;
}) {
  return (
    <i className={`block overflow-hidden rounded-full bg-line ${className}`}>
      <i
        className="block h-full rounded-full bg-accent"
        style={{ width: `${valor}%` }}
      />
    </i>
  );
}

function Cadeado() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="12"
      height="12"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      aria-hidden
      className="absolute right-1.5 top-1.5 text-ink-mute"
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function Peca({
  nome,
  livre,
  escolhida,
  conquista,
  aparencia,
  aoEscolher,
}: {
  nome: string;
  livre: boolean;
  escolhida: boolean;
  conquista: ConquistaDaSky | undefined;
  aparencia: PersonalizacaoDaSky;
  aoEscolher: () => void;
}) {
  const titulo =
    livre || !conquista
      ? nome
      : `${conquista.meta} (${conquista.feito} de ${conquista.total})`;
  return (
    <button
      type="button"
      onClick={aoEscolher}
      aria-pressed={escolhida}
      aria-disabled={!livre}
      title={titulo}
      aria-label={livre ? nome : `${nome}, trancada. ${titulo}`}
      className={`relative grid justify-items-center gap-1.5 rounded-xl border px-1 pb-2 pt-2.5 text-rotulo transition-colors ${
        !livre
          ? "cursor-default border-dashed border-line text-ink-mute"
          : escolhida
            ? "border-ink bg-panel-soft text-ink"
            : "border-line text-ink-soft hover:border-ink/40"
      }`}
    >
      {conquista?.nova && livre ? (
        <em className="absolute left-1.5 top-1.5 rounded-md bg-accent px-1 text-[10px] font-semibold not-italic text-accent-contrast">
          Nova
        </em>
      ) : null}
      {!livre ? <Cadeado /> : null}
      <span
        style={
          livre
            ? undefined
            : { filter: "grayscale(1) brightness(.42) contrast(1.1)" }
        }
      >
        <Sky aparencia={aparencia} tamanho={44} />
      </span>
      {nome}
      {!livre && conquista ? (
        <Barra
          valor={percentual(conquista.feito, conquista.total)}
          className="mt-0.5 h-[3px] w-[70%]"
        />
      ) : null}
    </button>
  );
}

function Chave({
  titulo,
  ajuda,
  ligada,
  desabilitada,
  aoMudar,
}: {
  titulo: string;
  ajuda: string;
  ligada: boolean;
  desabilitada: boolean;
  aoMudar: (v: boolean) => void;
}) {
  return (
    <div className="mt-6 flex items-center justify-between gap-4">
      <div>
        <span className="block text-apoio font-semibold text-ink-soft">
          {titulo}
        </span>
        <small className="mt-1 block text-apoio text-ink-mute">{ajuda}</small>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={ligada}
        aria-label={titulo}
        disabled={desabilitada}
        onClick={() => aoMudar(!ligada)}
        className={`relative h-[22px] w-10 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${ligada ? "bg-accent" : "bg-line"}`}
      >
        <span
          className={`absolute left-[3px] top-[3px] h-4 w-4 rounded-full bg-white transition-transform ${ligada ? "translate-x-[18px]" : ""}`}
        />
      </button>
    </div>
  );
}
