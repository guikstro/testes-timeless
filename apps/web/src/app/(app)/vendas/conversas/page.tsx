import { apiFetch } from "@/lib/api-client";
import { periodoGlobal } from "@/lib/periodo-global";
import { AvisoDeMedicao } from "@/components/aviso-de-medicao";
import { conexaoDoWhatsApp, ConexaoDoWhatsApp } from "@/lib/conexao-do-whatsapp";
import { hojeEmBrasilia, inicioDaMedicao, medicaoDeLeads } from "@/lib/medicao-de-leads";
import { Caixa } from "@/lib/conversas/tipos";
import { InboxView } from "./inbox-view";
import { consultaDoFiltro } from "@/lib/conversas/consulta-do-filtro";

export const metadata = { title: "Conversas" };


/**
 * Mesma regra da ficha do lead: responder exige uma conexão por QR Code ativa.
 * Explicar o porquê na própria caixa evita a pessoa escrever uma resposta e só
 * então descobrir que ela não pode sair.
 */
function motivoParaNaoResponder(conexao: ConexaoDoWhatsApp | null | undefined): string | null {
  // Sem saber o estado, não se inventa motivo: a própria tentativa de envio
  // diz se deu certo.
  if (conexao === undefined) return null;
  if (!conexao || conexao.status === "DISCONNECTED") {
    return "Conecte um número de WhatsApp para responder por aqui.";
  }
  if (conexao.status === "PENDING_QR") {
    return "Leia o QR Code na tela de integrações para ativar a conexão.";
  }
  if (conexao.provider !== "EVOLUTION") {
    return "Responder pela plataforma está disponível apenas na conexão por QR Code.";
  }
  return null;
}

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
