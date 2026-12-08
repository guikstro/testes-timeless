import { apiFetch } from "@/lib/api-client";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/skeleton";
import { CreateRuleForm } from "./create-rule-form";
import { DeleteRuleButton } from "./delete-rule-button";
import { ExpedienteForm } from "./expediente-form";
import { VendaPelaConversaForm } from "./venda-pela-conversa-form";
import { RelatorioSemanalForm } from "./relatorio-semanal-form";
import { IaForm } from "./ia-form";
import type { SituacaoDaIa } from "@/lib/ia";
import { sessaoAtual } from "@/lib/sessao";
import { pode } from "@/lib/permissoes";

interface Organizacao {
  expedienteAtivo: boolean;
  expedienteDias: number[];
  expedienteInicio: number;
  expedienteFim: number;
  confirmaVendaDaConversa?: boolean;
  relatorioSemanal?: boolean;
}

interface ClassificationRule {
  id: string;
  targetStatus: "QUALIFIED" | "MEETING_SCHEDULED" | "WON";
  phrase: string;
  createdAt: string;
}

/** O que cada gatilho faz, com o tom do estágio para onde ele leva. */
const ALVO: Record<ClassificationRule["targetStatus"], { rotulo: string; tom: "info" | "warning" | "success" }> = {
  QUALIFIED: { rotulo: "Qualifica o contato", tom: "info" },
  MEETING_SCHEDULED: { rotulo: "Marca reunião", tom: "warning" },
  WON: { rotulo: "Marca venda", tom: "success" },
};

export async function AbaOperacao() {
  const [rules, organizacao, ia, sessao] = await Promise.all([
    apiFetch<ClassificationRule[]>("/classification-rules"),
    apiFetch<Organizacao>("/organizations/current"),
    apiFetch<SituacaoDaIa>("/ia/situacao").catch(() => null),
    sessaoAtual(),
  ]);

  return (
    <div className="space-y-5">
      <Card className="p-6">
        <CardHeader
          title="Resumo da semana"
          description="Os números da semana entregues toda segunda, para acompanhar sem abrir o sistema."
          className="mb-5"
        />
        <RelatorioSemanalForm ligado={organizacao.relatorioSemanal ?? false} />
      </Card>

      {ia ? (
        <Card className="p-6">
          <CardHeader
            title="Inteligência artificial"
            description="Chat do painel, leitura das conversas e análise do relatório."
            className="mb-5"
          />
          {/* Cota, chave e limite diário são da operação da Timeless: o cliente vê só se a IA está ligada. */}
          <IaForm
            situacao={ia}
            podeEditar={pode(sessao, "settings.manage")}
            daTimeless={sessao.impersonating || sessao.user.platformRole !== null}
          />
        </Card>
      ) : null}

      {/*
        O horário vem antes dos gatilhos porque ele muda a leitura de um
        número que está na abertura do dashboard, enquanto os gatilhos mexem
        no que acontece daqui para a frente.
      */}
      <Card className="p-6">
        <CardHeader
          title="Horário de atendimento"
          description="Define como o tempo de resposta é contado em toda a plataforma."
          className="mb-5"
        />
        <ExpedienteForm
          ativo={organizacao.expedienteAtivo}
          dias={organizacao.expedienteDias}
          inicio={organizacao.expedienteInicio}
          fim={organizacao.expedienteFim}
        />
      </Card>

      <Card className="p-6">
        <CardHeader
          title="Frases que avançam o contato"
          description="Quando o cliente escrever uma destas frases, o contato muda de etapa sozinho. Ex.: “quero contratar” leva para Qualificado."
          className="mb-5"
        />

        <div className="mb-5">
          <CreateRuleForm />
        </div>

        {rules.length === 0 ? (
          <EmptyState
            title="Nenhum gatilho configurado"
            description="Sem gatilhos, o contato só muda de etapa quando alguém o move à mão."
          />
        ) : (
          <ul className="divide-y divide-line/60 overflow-hidden rounded-xl border border-line/70">
            {rules.map((rule) => (
              <li key={rule.id} className="flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-panel-soft/50">
                <Badge tone={ALVO[rule.targetStatus].tom}>{ALVO[rule.targetStatus].rotulo}</Badge>
                {/* A frase em mono e entre aspas: é texto literal, e o espaço
                    em branco nela muda o que casa. */}
                <code className="min-w-0 flex-1 truncate font-mono text-apoio text-ink-soft" title={rule.phrase}>
                  &ldquo;{rule.phrase}&rdquo;
                </code>
                <DeleteRuleButton id={rule.id} />
              </li>
            ))}
          </ul>
        )}

        <div className="mt-5 border-t border-line/60 pt-5">
          <VendaPelaConversaForm confirma={organizacao.confirmaVendaDaConversa ?? true} />
        </div>

        <p className="mt-3 text-rotulo leading-relaxed text-ink-mute">
          Prefira frases distintas e específicas. Uma frase genérica como &ldquo;ok&rdquo; qualificaria quase toda
          conversa, e um funil que qualifica todo mundo não separa ninguém.
        </p>
      </Card>
    </div>
  );
}
