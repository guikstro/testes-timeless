import { apiFetch } from "@/lib/api-client";
import { formatCentsAsBRL } from "@/lib/currency";
import type { Metricas } from "@/lib/metricas";
import { sessaoAtual } from "@/lib/sessao";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { GrupoDePilulas } from "@/components/ui/pill-group";
import { AcoesDoRegistro, NovoRegistro } from "./registro-da-equipe";
import {
  diaDaSemana,
  diaEMes,
  fraseDoPeriodo,
  ROTULO_DA_TRILHA,
  SITUACAO,
  type Acompanhamento,
  type Registro,
} from "./tipos";

export const metadata = { title: "Acompanhamento" };

const PERIODOS = [
  { chave: "7", rotulo: "7 dias", frase: "Nos últimos 7 dias" },
  { chave: "30", rotulo: "30 dias", frase: "Nos últimos 30 dias" },
  { chave: "90", rotulo: "90 dias", frase: "Nos últimos 90 dias" },
] as const;

interface Overview {
  metricas: Metricas;
  byOrigin: {
    label: string;
    leads: number;
    clientes: number;
    revenueCents: number;
  }[];
}

interface ResumoDoInstagram {
  conectado: boolean;
  perfil: { usuario: string | null; seguidores: number | null } | null;
  totais: {
    publicacoes: number;
    alcance: number;
    conversas: number;
    novosSeguidores: number | null;
  };
}

/** AAAA-MM-DD no fuso de Brasília, que é onde os clientes estão. */
function diaEmBrasilia(deslocamentoEmDias = 0): string {
  const agora = new Date(Date.now() - 3 * 60 * 60 * 1000 - deslocamentoEmDias * 24 * 60 * 60 * 1000);
  return agora.toISOString().slice(0, 10);
}

const inteiro = (n: number | null | undefined) => (n === null || n === undefined ? "—" : n.toLocaleString("pt-BR"));

export default async function AcompanhamentoPage({ searchParams }: { searchParams: Promise<{ periodo?: string }> }) {
  const { periodo: pedido } = await searchParams;
  const periodo = PERIODOS.find((p) => p.chave === pedido) ?? PERIODOS[0];
  const dias = Number(periodo.chave);
  const hoje = diaEmBrasilia();
  const de = diaEmBrasilia(dias - 1);

  const [sessao, dados, overview, instagram] = await Promise.all([
    sessaoAtual(),
    apiFetch<Acompanhamento>(`/acompanhamento?de=${de}&ate=${hoje}`).catch(() => null),
    apiFetch<Overview>(`/analytics/overview?days=${dias}`).catch(() => null),
    apiFetch<ResumoDoInstagram>(`/integrations/instagram?days=${dias}`).catch(() => null),
  ]);

  const podeEscrever = sessao?.capacidades.includes("acompanhamento.manage") ?? false;
  const registros = dados?.registros ?? [];
  const aguardando = dados?.aguardando ?? [];
  const notas = registros.filter((r) => r.tipo === "NOTA");
  const entregas = registros.filter((r) => r.tipo === "ENTREGA");
  const posts = registros.filter((r) => r.tipo === "POST");
  const metricas = overview?.metricas ?? null;
  const melhorOrigem = [...(overview?.byOrigin ?? [])].sort((a, b) => b.clientes - a.clientes || b.leads - a.leads)[0];
  const frase = fraseDoPeriodo(periodo.frase, registros, metricas?.conversas ?? null);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Acompanhamento</h1>
          <p className="mt-1 text-corpo text-ink-mute">O que a Timeless fez pelo seu negócio, trilha por trilha.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {podeEscrever ? <NovoRegistro hoje={hoje} /> : null}
          <GrupoDePilulas
            opcoes={PERIODOS.map((p) => ({
              chave: p.chave,
              rotulo: p.rotulo,
              href: `/acompanhamento?periodo=${p.chave}`,
            }))}
            ativo={periodo.chave}
          />
        </div>
      </div>

      <p className="font-display text-destaque leading-snug text-ink">
        {frase.inicio},{" "}
        {frase.feito.length ? (
          <>a equipe {frase.feito.join(" e ")}</>
        ) : (
          <>a equipe seguiu cuidando das suas campanhas</>
        )}
        {frase.contatos ? <>, e os anúncios trouxeram {frase.contatos}.</> : "."}
      </p>

      {aguardando.length ? (
        <div className="rounded-2xl border border-warning-line/70 bg-warning-soft p-5">
          <p className="text-corpo font-semibold text-warning">Aguardando você</p>
          <ul className="mt-2 flex flex-col gap-2">
            {aguardando.map((r) => (
              <li key={r.id} className="text-corpo text-ink">
                <span className="font-medium">{r.titulo ?? ROTULO_DA_TRILHA[r.trilha]}</span>
                <span className="text-ink-soft"> · {r.texto}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <Card className="p-6">
        <CardHeader title="O que fizemos" description={`${periodo.rotulo}, da nota mais recente para a mais antiga.`} />
        {notas.length ? (
          <ul className="mt-5 flex flex-col divide-y divide-line/60">
            {notas.map((r) => (
              <ItemDeNota key={r.id} registro={r} podeEscrever={podeEscrever} />
            ))}
          </ul>
        ) : (
          <Vazio>Nenhuma nota neste período.</Vazio>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6">
          <CardHeader title="Tráfego" description="Os anúncios no período." />
          {metricas ? (
            <dl className="mt-5 grid grid-cols-2 gap-4">
              <Numero rotulo="Conversas" valor={inteiro(metricas.conversas)} />
              <Numero rotulo="Clientes" valor={inteiro(metricas.clientes)} />
              <Numero rotulo="Investido" valor={formatCentsAsBRL(metricas.investidoCentavos)} />
              <Numero
                rotulo="Custo por cliente"
                valor={
                  metricas.custoPorClienteCentavos === null ? "—" : formatCentsAsBRL(metricas.custoPorClienteCentavos)
                }
              />
            </dl>
          ) : (
            <Vazio>Os números dos anúncios não carregaram.</Vazio>
          )}
          {melhorOrigem && melhorOrigem.leads > 0 ? (
            <p className="mt-5 text-apoio text-ink-mute">
              Origem que mais trouxe: <span className="font-medium text-ink-soft">{melhorOrigem.label}</span> (
              {inteiro(melhorOrigem.leads)} {melhorOrigem.leads === 1 ? "contato" : "contatos"})
            </p>
          ) : null}
        </Card>

        <Card className="p-6">
          <CardHeader title="Site" description="Entregas e ajustes." />
          {entregas.length ? (
            <ol className="mt-5 flex flex-col gap-4">
              {entregas.map((r) => (
                <ItemComSituacao key={r.id} registro={r} podeEscrever={podeEscrever} />
              ))}
            </ol>
          ) : (
            <Vazio>Nenhuma entrega no site neste período.</Vazio>
          )}
        </Card>

        <Card className="p-6">
          <CardHeader
            title="Instagram"
            description={instagram?.perfil?.usuario ? `@${instagram.perfil.usuario}` : "Posts e alcance."}
          />
          {instagram?.conectado ? (
            <dl className="mt-5 grid grid-cols-2 gap-4">
              <Numero rotulo="Publicações" valor={inteiro(instagram.totais.publicacoes)} />
              <Numero rotulo="Alcance" valor={inteiro(instagram.totais.alcance)} />
              <Numero rotulo="Novos seguidores" valor={inteiro(instagram.totais.novosSeguidores)} />
              <Numero rotulo="Conversas" valor={inteiro(instagram.totais.conversas)} />
            </dl>
          ) : null}
          {posts.length ? (
            <ol className="mt-5 flex flex-col gap-4">
              {posts.map((r) => (
                <ItemComSituacao key={r.id} registro={r} podeEscrever={podeEscrever} />
              ))}
            </ol>
          ) : !instagram?.conectado ? (
            <Vazio>Nenhum post registrado neste período.</Vazio>
          ) : null}
        </Card>
      </div>
    </div>
  );
}

function Numero({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <dt className="text-apoio text-ink-mute">{rotulo}</dt>
      <dd className="mt-0.5 font-display text-destaque font-semibold tabular-nums text-ink">{valor}</dd>
    </div>
  );
}

function Vazio({ children }: { children: React.ReactNode }) {
  return <p className="mt-5 text-corpo text-ink-mute">{children}</p>;
}

function Link({ href }: { href: string | null }) {
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-apoio font-medium text-brand-ink underline-offset-2 hover:underline"
    >
      Abrir
    </a>
  );
}

function ItemDeNota({ registro, podeEscrever }: { registro: Registro; podeEscrever: boolean }) {
  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-2 py-4 first:pt-0 last:pb-0">
      <span className="w-28 shrink-0 text-apoio capitalize text-ink-mute">{diaDaSemana(registro.data)}</span>
      <div className="min-w-0 flex-1">
        <Badge>{ROTULO_DA_TRILHA[registro.trilha]}</Badge>
        <p className="mt-2 whitespace-pre-line text-corpo text-ink">{registro.texto}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <Link href={registro.link} />
          {podeEscrever ? <AcoesDoRegistro registro={registro} /> : null}
        </div>
      </div>
    </li>
  );
}

function ItemComSituacao({ registro, podeEscrever }: { registro: Registro; podeEscrever: boolean }) {
  const situacao = registro.situacao ? SITUACAO[registro.situacao] : null;
  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-apoio tabular-nums text-ink-mute">{diaEMes(registro.data)}</span>
        {situacao ? <Badge tone={situacao.tom}>{situacao.rotulo}</Badge> : null}
      </div>
      <p className="text-corpo font-medium text-ink">{registro.titulo}</p>
      <p className="whitespace-pre-line text-apoio text-ink-soft">{registro.texto}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Link href={registro.link} />
        {podeEscrever ? <AcoesDoRegistro registro={registro} /> : null}
      </div>
    </li>
  );
}
