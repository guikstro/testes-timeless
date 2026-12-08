import type { EtapaDoLugar } from "./cidades";
import Link from "next/link";
import type { Vocabulario } from "@/lib/vocabulario";

/** O que a API devolve sobre os cliques. Tipos compartilhados pela lista e pela página do link. */
export interface Funil {
  cliques: number;
  conversas: number;
  qualificados: number;
  reunioes: number;
  contratos: number;
}

export interface FunilDoLink extends Funil {
  id: string;
  nome: string;
  origem: string | null;
  robos: number;
  repetidos: number;
  alerta: boolean;
}

export interface FunilPorLink {
  dias: number;
  total: Funil;
  robos: number;
  repetidos: number;
  links: FunilDoLink[];
  /** Cidades e estados de todos os links; ausentes na API anterior. */
  locais?: {
    nome: string;
    total: number;
    cliques?: number;
    conversas?: number;
    qualificados?: number;
    reunioes?: number;
    contratos?: number;
    etapa?: EtapaDoLugar;
  }[];
  estados?: { uf: string; total: number; etapa?: EtapaDoLugar }[];
  semLocal?: number;
}

const inteiro = (n: number) => n.toLocaleString("pt-BR");
const taxa = (parte: number, todo: number) => (todo > 0 ? `${Math.round((parte / todo) * 100)}%` : "—");

function etapas(v: Vocabulario): { chave: keyof Funil; rotulo: string; ajuda: string }[] {
  return [
    {
      chave: "cliques",
      rotulo: "Cliques reais",
      ajuda: "Pessoas que clicaram. Robôs, prévias de link e cliques repetidos ficam de fora.",
    },
    { chave: "conversas", rotulo: "Conversas", ajuda: "Quem clicou e enviou a primeira mensagem no WhatsApp." },
    { chave: "qualificados", rotulo: "Qualificados", ajuda: "Conversas que a equipe marcou como oportunidade real." },
    { chave: "reunioes", rotulo: v.agendados, ajuda: "Quem já tem horário marcado." },
    { chave: "contratos", rotulo: v.fechados, ajuda: `Quem ${v.verboDoFechamento}. Marcado pela equipe no Funil.` },
  ];
}

/**
 * O caminho do clique ao contrato, em barras que encolhem.
 *
 * Cada etapa mostra quantos passaram e a taxa em relação à anterior, que é o
 * número que diz onde as pessoas estão se perdendo: muito clique e pouca
 * conversa é problema da página ou do link; muita conversa e pouco contrato é
 * problema do atendimento.
 */
export function BarrasDoFunil({ funil, vocabulario }: { funil: Funil; vocabulario: Vocabulario }) {
  const ETAPAS = etapas(vocabulario);
  const maior = Math.max(funil.cliques, funil.conversas, 1);
  return (
    <ol className="grid gap-2.5">
      {ETAPAS.map((etapa, i) => {
        const valor = funil[etapa.chave];
        const anterior = i > 0 ? funil[ETAPAS[i - 1].chave] : null;
        return (
          <li
            key={etapa.chave}
            className="grid grid-cols-[7.5rem_minmax(0,1fr)_7.5rem] items-center gap-3 sm:grid-cols-[9rem_minmax(0,1fr)_11rem]"
          >
            <span className="text-apoio text-ink-soft" title={etapa.ajuda}>
              {etapa.rotulo}
            </span>
            <span className="h-7 overflow-hidden rounded-lg bg-panel-soft">
              <span
                className="flex h-full items-center rounded-lg bg-accent/80 px-2 text-apoio font-semibold tabular-nums text-white"
                style={{ width: `${Math.max((valor / maior) * 100, valor > 0 ? 6 : 0)}%` }}
              >
                {valor > 0 ? inteiro(valor) : null}
              </span>
            </span>
            {/*
              Duas leituras, cada uma com o seu "de quê": a porcentagem sozinha
              ("Vendas 56%") era lida como 56% dos cliques, quando é da etapa
              anterior.
            */}
            <span className="text-right text-apoio leading-tight tabular-nums text-ink-mute">
              {anterior !== null ? (
                <>
                  <span className="block text-ink-soft">
                    {taxa(valor, anterior)} de {ETAPAS[i - 1].rotulo.toLowerCase()}
                  </span>
                  {i > 1 ? <span className="block">{taxa(valor, funil.cliques)} dos cliques</span> : null}
                </>
              ) : valor === 0 ? (
                "0"
              ) : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** O aviso de link que recebe gente e não gera conversa: dinheiro ou esforço indo embora. */
export function AlertasDeLinks({ links }: { links: FunilDoLink[] }) {
  const comAlerta = links.filter((l) => l.alerta);
  if (comAlerta.length === 0) return null;
  return (
    <div role="status" className="rounded-2xl border border-warning-line bg-warning-soft p-4">
      <p className="font-semibold text-ink">
        {comAlerta.length === 1
          ? "1 link recebe cliques e não gera conversa"
          : `${comAlerta.length} links recebem cliques e não geram conversa`}
      </p>
      <p className="mt-0.5 text-apoio text-ink-soft">
        Gente está clicando e não está mandando mensagem. Vale conferir se a página abre bem no celular e se o botão
        leva ao WhatsApp certo.
      </p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {comAlerta.map((l) => (
          <li key={l.id}>
            <Link
              href={`/anuncios/links/${l.id}`}
              className="focus-ring inline-block rounded-full border border-line bg-panel px-3 py-1 text-apoio text-ink hover:border-ink-mute"
            >
              {l.nome} · {inteiro(l.cliques)} cliques, 0 conversas
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A linha de rodapé que explica o que ficou de fora, para o número não parecer menor sem motivo. */
export function NotaDoQueFicouDeFora({ robos, repetidos }: { robos: number; repetidos: number }) {
  if (robos + repetidos === 0) return null;
  return (
    <p className="text-apoio text-ink-mute">
      Fora da conta: {inteiro(robos)} {robos === 1 ? "acesso" : "acessos"} de robô ou prévia de link (o WhatsApp e o
      Instagram abrem o link sozinhos para montar a prévia) e {inteiro(repetidos)}{" "}
      {repetidos === 1 ? "clique repetido" : "cliques repetidos"} da mesma pessoa em menos de 30 minutos.
    </p>
  );
}

/** Cada link lado a lado no funil: é aqui que se vê qual origem traz contrato, e não só clique. */
export function TabelaDoFunil({ links, vocabulario }: { links: FunilDoLink[]; vocabulario: Vocabulario }) {
  const comMovimento = links
    .filter((l) => l.cliques + l.conversas > 0)
    .sort((a, b) => b.contratos - a.contratos || b.conversas - a.conversas || b.cliques - a.cliques);
  if (comMovimento.length === 0) return null;
  const colunas: { chave: keyof Funil; rotulo: string }[] = [
    { chave: "cliques", rotulo: "Cliques" },
    { chave: "conversas", rotulo: "Conversas" },
    { chave: "qualificados", rotulo: "Qualificados" },
    { chave: "reunioes", rotulo: vocabulario.agendados },
    { chave: "contratos", rotulo: vocabulario.fechados },
  ];
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full min-w-[34rem] text-apoio">
        <thead>
          <tr className="border-b border-line text-left text-ink-mute">
            <th className="px-1 py-2 font-medium">Link</th>
            {colunas.map((c) => (
              <th key={c.chave} className="px-1 py-2 text-right font-medium">
                {c.rotulo}
              </th>
            ))}
            <th className="px-1 py-2 text-right font-medium" title="Quantos de cada 100 cliques mandaram mensagem">
              Chegou ao WhatsApp
            </th>
            <th className="px-1 py-2 text-right font-medium" title="Quantos de cada 100 cliques viraram venda">
              Clique → venda
            </th>
          </tr>
        </thead>
        <tbody>
          {comMovimento.map((l) => (
            <tr key={l.id} className="border-b border-line/60 last:border-0">
              <td className="max-w-[14rem] truncate px-1 py-2">
                <Link href={`/anuncios/links/${l.id}`} className="focus-ring rounded text-ink hover:underline">
                  {l.nome}
                </Link>
              </td>
              {colunas.map((c) => (
                <td
                  key={c.chave}
                  className={`px-1 py-2 text-right tabular-nums ${c.chave === "contratos" && l.contratos > 0 ? "font-semibold text-accent" : "text-ink-soft"}`}
                >
                  {inteiro(l[c.chave])}
                </td>
              ))}
              <td
                className={`px-1 py-2 text-right tabular-nums ${l.alerta ? "font-medium text-amber-600 dark:text-amber-400" : "text-ink-mute"}`}
              >
                {taxa(l.conversas, l.cliques)}
              </td>
              <td
                className={`px-1 py-2 text-right tabular-nums ${l.contratos > 0 ? "text-ink-soft" : "text-ink-mute"}`}
              >
                {taxa(l.contratos, l.cliques)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
