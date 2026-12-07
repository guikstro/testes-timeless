import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { sessaoAtual } from "@/lib/sessao";
import type { SituacaoDoCrm } from "./acoes";
import { FormularioDoCrm } from "./formulario-do-crm";

export const metadata = { title: "CRM" };

export default async function CrmPage() {
  const { user, capacidades } = await sessaoAtual();
  const situacao = await apiFetch<SituacaoDoCrm>("/integrations/crm").catch(() => null);
  const podeMudar = capacidades.includes("integration.manage");

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/ajustes/conexoes" className="focus-ring rounded text-apoio text-ink-mute hover:text-ink">
        Conexões
      </Link>
      <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink">CRM</h1>
      <p className="mt-1.5 max-w-2xl text-corpo text-ink-soft">
        Cada contato que chega pelo WhatsApp vai direto para o seu CRM, com a origem (anúncio, campanha e termo pesquisado). Quando o
        contato muda de etapa ou vira cliente, o CRM também fica sabendo. Substitui Pluga, BotConversa e automações de n8n.
      </p>

      {situacao === null ? (
        <p className="mt-6 rounded-xl bg-danger-soft px-4 py-3 text-corpo text-danger">Não foi possível consultar a conexão agora.</p>
      ) : (
        <FormularioDoCrm inicial={situacao} podeMudar={podeMudar} daEquipe={Boolean(user.platformRole)} />
      )}
    </div>
  );
}
