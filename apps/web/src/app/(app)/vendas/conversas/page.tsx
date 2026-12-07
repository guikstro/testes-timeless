import { apiFetch } from "@/lib/api-client";
import { periodoGlobal } from "@/lib/periodo-global";
import { AvisoDeMedicao } from "@/components/aviso-de-medicao";
import { conexaoDoWhatsApp } from "@/lib/conexao-do-whatsapp";
import { motivoParaNaoResponder } from "@/lib/conversas/motivo-para-nao-responder";
import { hojeEmBrasilia, inicioDaMedicao, medicaoDeLeads } from "@/lib/medicao-de-leads";
import { Caixa } from "@/lib/conversas/tipos";
import { InboxView } from "./inbox-view";
import { consultaDoFiltro } from "@/lib/conversas/consulta-do-filtro";

export const metadata = { title: "Conversas" };


export default async function ConversasPage({
  searchParams,
}: {
  searchParams: Promise<{ lead?: string; filtro?: string; periodo?: string; de?: string; ate?: string; days?: string }>;
}) {
  const busca = await searchParams;
  const { lead, filtro } = busca;
  // `?filtro=awaiting` vem do atalho "Responder" do dashboard.
  const filtroInicial = filtro === "awaiting" || filtro === "unread" || filtro === "antigas" ? filtro : "all";
  const global = await periodoGlobal(busca);
  const periodo = { de: global.de, ate: global.ate };

  // A primeira lista vem do servidor para a tela abrir preenchida; daí em
  // diante quem manda é o cliente, que troca de conversa sem recarregar.
  const [caixa, conexao] = await Promise.all([apiFetch<Caixa>(`/conversations?${new URLSearchParams(consultaDoFiltro(filtroInicial, periodo)).toString()}`), conexaoDoWhatsApp()]);

  /*
    Caixa vazia e sem WhatsApp: a caixa de entrada em branco, com "nenhuma
    conversa ainda" num canto, parecia uma tela quebrada. O que falta dizer é
    por que ela está vazia e o que fazer, e isso ocupa a tela no lugar dela.
  */
  const medicao = medicaoDeLeads({ conexao, ate: hojeEmBrasilia(), leads: caixa.total });
  if (medicao !== "medido") {
    return (
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Conversas</h1>
        <div className="mt-6">
          <AvisoDeMedicao medicao={medicao} desde={conexao ? inicioDaMedicao(conexao) : null} />
        </div>
        {medicao !== "whatsapp-fora" ? (
          <p className="py-16 text-center text-destaque text-ink-mute">Nenhuma conversa ainda.</p>
        ) : null}
      </div>
    );
  }

  return (
    <InboxView
      caixaInicial={caixa}
      motivoParaNaoResponder={motivoParaNaoResponder(conexao)}
      leadInicial={typeof lead === "string" && lead ? lead : null}
      filtroInicial={filtroInicial}
      periodo={periodo}
    />
  );
}
