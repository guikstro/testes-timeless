/* eslint-disable @next/next/no-img-element -- capas e foto vêm de endereços assinados da Meta, que mudam a cada leitura. */
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { fraseDoConteudo } from "@/lib/inicio/frase-do-conteudo";
import { FraseDoInicio } from "../dashboard/inicio/inicio-simples";
import { periodoContadoAteHoje } from "@/lib/periodo-global";
import { SeletorDePeriodo } from "@/components/seletor-de-periodo";
import { OPCOES_DO_PERIODO } from "@/lib/periodo-global-calculo";
import { dataCompleta, tempoRelativo } from "@/lib/relative-time";

export const metadata = { title: "Instagram" };

interface Publicacao {
  id: string;
  formato: "REELS" | "FEED" | "STORY" | string;
  legenda: string | null;
  link: string | null;
  capaUrl: string | null;
  publicadoEm: string;
  curtidas: number | null;
  comentarios: number | null;
  visualizacoes: number | null;
  alcance: number | null;
  salvamentos: number | null;
  compartilhamentos: number | null;
  interacoes: number | null;
  tempoMedioMs: number | null;
  conversas: number;
}

interface ResumoDoInstagram {
  conectado: boolean;
  perfil: {
    usuario: string | null;
    nome: string | null;
    fotoUrl: string | null;
    seguidores: number | null;
    publicacoes: number | null;
    atualizadoEm: string | null;
    erro: string | null;
  } | null;
  dias: number;
  totais: {
    publicacoes: number;
    visualizacoes: number;
    alcance: number;
    interacoes: number;
    salvamentos: number;
    compartilhamentos: number;
    conversas: number;
    novosSeguidores: number | null;
  };
  seguidores: { dia: string; seguidores: number }[];
  publicacoes: Publicacao[];
}

type Ordem = "recentes" | "vistas" | "conversas";

const inteiro = (n: number | null | undefined) => (n === null || n === undefined ? "—" : n.toLocaleString("pt-BR"));
const compacto = (n: number | null | undefined) =>
  n === null || n === undefined
    ? "—"
    : new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/**
 * O Instagram do cliente ao lado do que ele gera de negócio.
 *
 * Curtida e visualização sozinhas dizem se o conteúdo agradou; a coluna de
 * conversas diz se ele trouxe gente para o WhatsApp. É essa ligação que um
 * relatório de rede social comum não tem.
 */
export default async function InstagramPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string; ordem?: string; periodo?: string; de?: string; ate?: string }>;
}) {
  const busca = await searchParams;
  const periodo = await periodoContadoAteHoje(busca);
  const dias = periodo.dias;
  const ordem: Ordem = busca.ordem === "vistas" || busca.ordem === "conversas" ? busca.ordem : "recentes";
  const dados = await apiFetch<ResumoDoInstagram>(`/integrations/instagram?days=${dias}`).catch(() => null);

  if (!dados || !dados.conectado || !dados.perfil) {
    return <SemInstagram erro={dados?.perfil?.erro ?? null} conectado={Boolean(dados?.conectado)} />;
  }

  const { perfil, totais } = dados;
  const publicacoes = [...dados.publicacoes].sort((a, b) =>
    ordem === "vistas"
      ? (b.visualizacoes ?? 0) - (a.visualizacoes ?? 0)
      : ordem === "conversas"
        ? b.conversas - a.conversas || (b.visualizacoes ?? 0) - (a.visualizacoes ?? 0)
        : Date.parse(b.publicadoEm) - Date.parse(a.publicadoEm),
  );
  const href = (extra: { ordem?: Ordem }) =>
    `/conteudo?periodo=${periodo.chave}${(extra.ordem ?? ordem) !== "recentes" ? `&ordem=${extra.ordem ?? ordem}` : ""}`;

  return (
    <div className="w-full max-w-7xl space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          {perfil.fotoUrl ? (
            <img
              src={perfil.fotoUrl}
              alt=""
              className="h-14 w-14 shrink-0 rounded-full border border-line object-cover"
            />
          ) : (
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-panel-soft font-display text-xl text-ink-mute">
              {(perfil.usuario ?? "?").charAt(0).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <h1 className="truncate font-display text-2xl font-semibold tracking-tight text-ink">
              @{perfil.usuario ?? "instagram"}
            </h1>
            <p className="text-apoio text-ink-mute">
              {inteiro(perfil.seguidores)} seguidores
              {totais.novosSeguidores !== null && totais.novosSeguidores !== 0 ? (
                <span className={totais.novosSeguidores > 0 ? "text-accent" : ""}>
                  {" "}
                  · {totais.novosSeguidores > 0 ? "+" : ""}
                  {inteiro(totais.novosSeguidores)} no período
                </span>
              ) : null}
              {perfil.atualizadoEm ? (
                <span title={dataCompleta(perfil.atualizadoEm)}>
                  {" "}
                  · atualizado {tempoRelativo(perfil.atualizadoEm)}
                </span>
              ) : null}
            </p>
          </div>
        </div>
        <SeletorDePeriodo
          periodo={periodo}
          opcoes={OPCOES_DO_PERIODO.filter((o) => ["hoje", "7", "30", "90"].includes(o.chave))}
          comPersonalizado={false}
        />
      </header>

      {perfil.erro ? (
        <p
          role="status"
          className="rounded-2xl border border-warning-line bg-warning-soft px-4 py-3 text-apoio text-ink-soft"
        >
          {perfil.erro}
        </p>
      ) : null}

      <div className="-mt-4 max-w-3xl">
        <FraseDoInicio
          frase={fraseDoConteudo(
            totais,
            [...dados.publicacoes].sort((a, b) => b.conversas - a.conversas)[0] ?? null,
            periodo.chave === "hoje" ? "hoje" : `nos últimos ${dias} dias`,
          )}
        />
      </div>

      <section aria-label="Números do período" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Numero rotulo="Visualizações" valor={compacto(totais.visualizacoes)} />
        <Numero
          rotulo="Contas alcançadas"
          valor={compacto(totais.alcance)}
          ajuda="Soma do alcance de cada publicação"
        />
        <Numero rotulo="Interações" valor={compacto(totais.interacoes)} />
        <Numero
          rotulo="Salvos e enviados"
          valor={compacto(totais.salvamentos + totais.compartilhamentos)}
          ajuda="Os sinais mais fortes de conteúdo útil"
        />
        <Numero
          rotulo="Conversas no WhatsApp"
          valor={inteiro(totais.conversas)}
          destaque
          ajuda="Chegaram pelos links do Instagram (bio e stories)"
        />
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold tracking-tight text-ink">Publicações</h2>
            <p className="text-apoio text-ink-mute">
              {totais.publicacoes} {totais.publicacoes === 1 ? "publicação" : "publicações"} nos últimos {dias} dias.
            </p>
          </div>
          <nav className="flex rounded-full border border-line bg-panel p-1 text-apoio" aria-label="Ordenar">
            {(
              [
                ["recentes", "Mais recentes"],
                ["vistas", "Mais vistas"],
                ["conversas", "Mais conversas"],
              ] as const
            ).map(([chave, rotulo]) => (
              <Link
                key={chave}
                href={href({ ordem: chave })}
                aria-current={ordem === chave ? "true" : undefined}
                className={`focus-ring rounded-full px-3 py-1 ${ordem === chave ? "bg-ink font-medium text-canvas" : "text-ink-mute hover:text-ink"}`}
              >
                {rotulo}
              </Link>
            ))}
          </nav>
        </div>

        {publicacoes.length === 0 ? (
          <p className="rounded-2xl border border-line bg-panel px-4 py-10 text-center text-corpo text-ink-mute">
            Nenhuma publicação neste período.
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {publicacoes.map((p) => (
              <CartaoDaPublicacao key={p.id} p={p} />
            ))}
          </ul>
        )}
        <p className="text-apoio text-ink-mute">
          Conversas por publicação: quem chamou pelos links do Instagram nas 48 horas seguintes a ela. O link da bio não
          diz qual post a pessoa viu, então esta é a melhor aproximação disponível.
        </p>
      </section>
    </div>
  );
}

function Numero({
  rotulo,
  valor,
  ajuda,
  destaque,
}: {
  rotulo: string;
  valor: string;
  ajuda?: string;
  destaque?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 ${destaque ? "border-accent/40 bg-accent/10" : "border-line bg-panel"}`}
      title={ajuda}
    >
      <p className="text-apoio text-ink-mute">{rotulo}</p>
      <p className={`mt-1 font-display text-2xl font-semibold tabular-nums ${destaque ? "text-accent" : "text-ink"}`}>
        {valor}
      </p>
    </div>
  );
}

const FORMATO: Record<string, string> = { REELS: "Reels", FEED: "Post", STORY: "Story" };

function CartaoDaPublicacao({ p }: { p: Publicacao }) {
  const segundos = p.tempoMedioMs ? Math.round(p.tempoMedioMs / 1000) : null;
  const conteudo = (
    <>
      <div className="relative aspect-[4/5] overflow-hidden bg-panel-soft">
        {p.capaUrl ? (
          <img
            src={p.capaUrl}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
          />
        ) : (
          <span className="grid h-full place-items-center text-apoio text-ink-mute">Sem capa</span>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-0.5 text-rotulo font-medium text-white backdrop-blur">
          {FORMATO[p.formato] ?? p.formato}
        </span>
        {p.conversas > 0 ? (
          <span className="absolute right-3 top-3 rounded-full bg-accent px-2.5 py-0.5 text-rotulo font-semibold text-white">
            {p.conversas} {p.conversas === 1 ? "conversa" : "conversas"}
          </span>
        ) : null}
      </div>
      <div className="space-y-3 p-4">
        <p className="line-clamp-2 min-h-[2.5rem] text-apoio text-ink-soft">{p.legenda || "Sem legenda"}</p>
        <dl className="grid grid-cols-3 gap-y-2 text-apoio">
          <Metrica rotulo="Visualizações" valor={compacto(p.visualizacoes)} />
          <Metrica rotulo="Alcance" valor={compacto(p.alcance)} />
          <Metrica rotulo="Curtidas" valor={compacto(p.curtidas)} />
          <Metrica rotulo="Comentários" valor={compacto(p.comentarios)} />
          <Metrica rotulo="Salvos" valor={compacto(p.salvamentos)} />
          <Metrica
            rotulo={segundos !== null ? "Assistido" : "Envios"}
            valor={segundos !== null ? `${segundos}s` : compacto(p.compartilhamentos)}
          />
        </dl>
        <p className="text-rotulo text-ink-mute" title={dataCompleta(p.publicadoEm)}>
          Publicado {tempoRelativo(p.publicadoEm)}
        </p>
      </div>
    </>
  );
  return (
    <li className="group overflow-hidden rounded-2xl border border-line bg-panel transition-colors hover:border-ink-mute/40">
      {p.link ? (
        <a href={p.link} target="_blank" rel="noopener noreferrer" className="focus-ring block">
          {conteudo}
        </a>
      ) : (
        conteudo
      )}
    </li>
  );
}

function Metrica({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <dt className="text-rotulo text-ink-mute">{rotulo}</dt>
      <dd className="font-medium tabular-nums text-ink">{valor}</dd>
    </div>
  );
}

function SemInstagram({ erro, conectado }: { erro: string | null; conectado: boolean }) {
  return (
    <div className="mx-auto max-w-2xl rounded-3xl border border-line bg-panel p-8 text-center">
      <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Instagram</h1>
      <p className="mx-auto mt-2 max-w-md text-corpo text-ink-soft">
        Veja o desempenho de cada post e Reels ao lado das conversas que eles trouxeram para o WhatsApp.
      </p>
      <p className="mx-auto mt-4 max-w-md text-apoio text-ink-mute">
        {erro ??
          (conectado
            ? "A primeira leitura acontece em até uma hora depois de escolher a Página do Facebook ligada ao Instagram."
            : "Para começar, conecte a Meta e escolha a Página do Facebook ligada ao Instagram comercial.")}
      </p>
      <Link
        href="/ajustes/conexoes/meta"
        className="focus-ring mt-6 inline-block rounded-full bg-ink px-5 py-2 text-corpo font-medium text-canvas"
      >
        Conectar a Meta
      </Link>
    </div>
  );
}
