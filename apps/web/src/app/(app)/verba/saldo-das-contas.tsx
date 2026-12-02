import type { Vocabulario } from "@/lib/vocabulario";
import { formatCentsAsBRL } from "@/lib/currency";
import { reais } from "@/lib/campanhas/resultado";
import { NomeDoCanal } from "../campanhas/previa-do-anuncio";
import type { LinhaDeCampanha } from "../campanhas/linhas-por-resultado";
import { FormularioDaRecarga } from "./formulario-da-recarga";
import { removerRecarga } from "./verba-actions";
import type { Recargas, SaudeDaConta } from "./tipos";

type Plataforma = "META" | "GOOGLE";

/**
 * Quanto dinheiro há em cada conta de anúncios, e o que ele já fez no período.
 *
 * O saldo da Meta vem da própria Meta. O do Google por Pix ou boleto não sai
 * em API nenhuma: vem das recargas registradas aqui, menos o gasto que o
 * Google informou desde a primeira delas. Ao lado do saldo, o que o dinheiro
 * do período trouxe, no idioma do negócio.
 */
export function SaldoDasContas({
  saude,
  metaEmUso = true,
  recargas,
  linhas,
  vocabulario,
  diasDecorridos,
  podeRegistrar,
}: {
  saude: SaudeDaConta | null;
  /** Sem a Meta em uso, o cartão dela só aparece com gasto no período. */
  metaEmUso?: boolean;
  recargas: Recargas | null;
  linhas: LinhaDeCampanha[];
  vocabulario: Vocabulario;
  /** Dias já corridos do período, para o ritmo de gasto. Null fora do mês atual. */
  diasDecorridos: number | null;
  podeRegistrar: boolean;
}) {
  const tem = (p: Plataforma) => linhas.some((l) => l.plataforma === p);
  const plataformas: Plataforma[] = [];
  if ((metaEmUso && saude) || tem("META")) plataformas.push("META");
  if (recargas?.saldos.GOOGLE || tem("GOOGLE")) plataformas.push("GOOGLE");
  if (plataformas.length === 0) return null;

  return (
    <section aria-labelledby="saldo-das-contas" className="space-y-3">
      <h2 id="saldo-das-contas" className="font-display text-xl font-semibold tracking-tight text-ink">
        Saldo nas contas
      </h2>
      <div className={`grid gap-4 ${plataformas.length > 1 ? "lg:grid-cols-2" : ""}`}>
        {plataformas.map((plataforma) => (
          <CartaoDaConta
            key={plataforma}
            plataforma={plataforma}
            saude={plataforma === "META" ? saude : null}
            metaEmUso={metaEmUso}
            recargas={recargas}
            linhas={linhas.filter((l) => l.plataforma === plataforma)}
            vocabulario={vocabulario}
            diasDecorridos={diasDecorridos}
            podeRegistrar={podeRegistrar}
          />
        ))}
      </div>
    </section>
  );
}

function CartaoDaConta({
  plataforma,
  saude,
  metaEmUso,
  recargas,
  linhas,
  vocabulario,
  diasDecorridos,
  podeRegistrar,
}: {
  plataforma: Plataforma;
  saude: SaudeDaConta | null;
  metaEmUso: boolean;
  recargas: Recargas | null;
  linhas: LinhaDeCampanha[];
  vocabulario: Vocabulario;
  diasDecorridos: number | null;
  podeRegistrar: boolean;
}) {
  const gasto = linhas.reduce((s, l) => s + l.gastoCentavos, 0);
  const conversas = linhas.reduce((s, l) => s + l.numeros.leads, 0);
  const fechados = linhas.reduce((s, l) => s + l.numeros.vendas, 0);
  const porDia = diasDecorridos && diasDecorridos > 0 && gasto > 0 ? gasto / diasDecorridos : null;

  const porRecarga = recargas?.saldos[plataforma] ?? null;
  const daConta = recargas?.recargas.filter((r) => r.plataforma === plataforma).slice(0, 3) ?? [];

  // O saldo e de onde ele vem. Conta da Meta paga no cartão não tem saldo:
  // tem limite (teto), e mostrar "saldo zero" seria um alarme falso.
  let saldo: { valor: number; rotulo: string; nota: string } | null = null;
  if (plataforma === "META" && saude?.saldoCentavos != null) {
    saldo = { valor: saude.saldoCentavos, rotulo: "Saldo disponível", nota: "Informado pela Meta" };
  } else if (plataforma === "META" && saude?.restanteDoTetoCentavos != null) {
    saldo = {
      valor: saude.restanteDoTetoCentavos,
      rotulo: "Disponível até o limite da conta",
      nota: saude.tetoConsumidoPorCento !== null ? `${saude.tetoConsumidoPorCento.toLocaleString("pt-BR")}% do limite usado` : "Informado pela Meta",
    };
  } else if (porRecarga) {
    saldo = {
      valor: porRecarga.saldoCentavos,
      rotulo: "Saldo estimado",
      nota: `${reais(porRecarga.recarregadoCentavos)} recarregados desde ${dataCurta(porRecarga.desde)}, ${reais(porRecarga.gastoDesdeCentavos)} já usados`,
    };
  }

  const diasRestantes = saldo && porDia && saldo.valor > 0 ? Math.floor(saldo.valor / porDia) : null;
  const acabando = diasRestantes !== null && diasRestantes <= 5;
  const parada = plataforma === "META" && saude?.gravidade === "parada";

  return (
    <article className="flex flex-col rounded-2xl border border-line bg-panel p-5">
      <header className="flex items-center justify-between gap-3">
        <NomeDoCanal plataforma={plataforma} />
        {plataforma === "META" && saude?.status ? (
          <span
            className={`rounded-full px-2.5 py-0.5 text-apoio font-medium ${
              saude.gravidade === "ok" ? "bg-success-soft text-success" : saude.gravidade === "parada" ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning"
            }`}
          >
            {saude.status.rotulo}
          </span>
        ) : null}
      </header>

      <div className="mt-5">
        {saldo ? (
          <>
            <p className="text-apoio text-ink-mute">{saldo.rotulo}</p>
            <p className={`mt-1 font-display text-4xl font-semibold tabular-nums tracking-tight ${saldo.valor < 0 || parada ? "text-danger" : "text-ink"}`}>
              {formatCentsAsBRL(saldo.valor)}
            </p>
            <p className="mt-1 text-apoio text-ink-mute">{saldo.nota}</p>
            {diasRestantes !== null ? (
              <p className={`mt-2 text-corpo font-medium ${acabando ? "text-warning" : "text-ink-soft"}`}>
                {acabando ? "Atenção: " : ""}
                {diasRestantes === 0 ? "acaba hoje no ritmo atual" : `dura cerca de ${diasRestantes} ${diasRestantes === 1 ? "dia" : "dias"} no ritmo atual`}
              </p>
            ) : null}
            {parada && saude?.status?.oQueFazer ? <p className="mt-2 text-corpo text-danger">{saude.status.oQueFazer}</p> : null}
          </>
        ) : plataforma === "GOOGLE" ? (
          <>
            <p className="text-destaque font-medium text-ink">Saldo ainda não acompanhado</p>
            <p className="mt-1 max-w-md text-corpo text-ink-mute">
              O Google não informa o saldo de contas pagas por Pix ou boleto. Registre cada recarga e o painel desconta o gasto
              automaticamente.
            </p>
          </>
        ) : !metaEmUso ? (
          <>
            <p className="text-destaque font-medium text-ink">Sem conexão ativa</p>
            <p className="mt-1 text-corpo text-ink-mute">O saldo da Meta não é acompanhado. Abaixo, o gasto já registrado no período.</p>
          </>
        ) : (
          <>
            <p className="text-destaque font-medium text-ink">Saldo ainda não lido</p>
            <p className="mt-1 text-corpo text-ink-mute">A leitura da conta chega na próxima sincronização com a Meta.</p>
          </>
        )}
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4">
        <Numero rotulo="Investido no período" valor={reais(gasto)} />
        <Numero rotulo={conversas === 1 ? "Conversa" : "Conversas"} valor={conversas.toLocaleString("pt-BR")} />
        <Numero rotulo={vocabulario.fechados} valor={fechados.toLocaleString("pt-BR")} destaque={fechados > 0} />
      </dl>

      {plataforma === "GOOGLE" && (podeRegistrar || daConta.length > 0) ? (
        <details className="group mt-4">
          <summary className="focus-ring w-fit cursor-pointer list-none rounded text-corpo font-medium text-accent hover:underline [&::-webkit-details-marker]:hidden">
            {daConta.length ? "Recargas registradas" : "Registrar a primeira recarga"}
          </summary>
          {daConta.length ? (
            <ul className="mt-3 divide-y divide-line text-corpo">
              {daConta.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-ink">
                    <span className="font-medium tabular-nums">{formatCentsAsBRL(r.valorCentavos)}</span>
                    <span className="text-ink-mute"> em {dataCurta(r.pagoEm)}{r.observacao ? ` · ${r.observacao}` : ""}</span>
                  </span>
                  {podeRegistrar ? (
                    <form action={removerRecarga.bind(null, r.id)}>
                      <button type="submit" className="focus-ring rounded text-apoio text-ink-mute hover:text-danger">
                        Excluir
                      </button>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          {podeRegistrar ? <FormularioDaRecarga plataforma={plataforma} /> : null}
        </details>
      ) : null}
    </article>
  );
}

function Numero({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-apoio text-ink-mute">{rotulo}</dt>
      <dd className={`mt-0.5 font-display text-xl font-semibold tabular-nums ${destaque ? "text-accent" : "text-ink"}`}>{valor}</dd>
    </div>
  );
}

function dataCurta(dia: string) {
  const [ano, mes, d] = dia.split("-");
  return `${d}/${mes}${ano === String(new Date().getFullYear()) ? "" : `/${ano}`}`;
}
