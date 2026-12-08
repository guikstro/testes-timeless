import { apiFetch } from "@/lib/api-client";
import Link from "next/link";
import { temLeads } from "@/lib/foco";
import { tempoRelativo } from "@/lib/relative-time";
import { sessaoAtual } from "@/lib/sessao";
import { COR_DA_MARCA, LogoCrm, LogoGoogleAds, LogoInstagram, LogoMeta, LogoWhatsApp } from "./logos";
import { Cartao, Tom } from "./integration-card";
import { fraseDasConexoes } from "./frase-das-conexoes";
import { conexoesEmBreve } from "./em-breve";

export const metadata = { title: "Conexões" };

interface ConexaoWhatsApp {
  provider: "CLOUD_API" | "EVOLUTION";
  status: "PENDING_QR" | "CONNECTED" | "DISCONNECTED";
}

interface ConexaoMeta {
  adAccountId: string;
  status: "CONNECTED" | "DISCONNECTED" | "TOKEN_EXPIRED" | "SYNC_FAILED";
  lastSyncedAt: string | null;
}

interface CampanhaDoGoogle {
  id: string;
}

/**
 * Nenhuma das três consultas pode derrubar a página.
 *
 * Esta tela existe justamente para dizer o que está fora do ar, e seria um
 * contrassenso ela mesma sumir quando uma integração falha. Falhou, aparece
 * como desconhecida.
 */
async function busca<T>(caminho: string): Promise<T | null> {
  try {
    return await apiFetch<T>(caminho);
  } catch {
    return null;
  }
}

export default async function IntegrationsPage() {
  const { organization, user } = await sessaoAtual();
  // Ligar outro sistema de vendas é configuração técnica: quem faz é a equipe Timeless.
  const daEquipe = Boolean(user.platformRole);
  // Presença local não usa WhatsApp: o que importa é o Google, e ele vem primeiro.
  const comLeads = temLeads(organization.foco);

  const [whatsapp, meta, campanhasDoGoogle, crm] = await Promise.all([
    comLeads ? busca<ConexaoWhatsApp | null>("/integrations/whatsapp") : Promise.resolve(null),
    busca<ConexaoMeta | null>("/integrations/meta"),
    busca<CampanhaDoGoogle[]>("/campaigns?platform=GOOGLE"),
    comLeads
      ? busca<{ configurado: boolean; ativo: boolean; ultimoErro: string | null; ultimoEnvioEm: string | null }>(
          "/integrations/crm",
        )
      : Promise.resolve(null),
  ]);

  const google = (
    <Cartao
      href="/ajustes/conexoes/google"
      nome="Google Ads"
      descricao={
        comLeads
          ? "Registre campanhas e o gasto diário para medir o custo por contato."
          : "O script manda o gasto, as ligações e os pedidos de rota de cada campanha."
      }
      cor={COR_DA_MARCA.google}
      logo={<LogoGoogleAds />}
      {...padrao(estadoDoGoogle(campanhasDoGoogle))}
    />
  );

  // A frase do topo, no padrão do Início: o que pede atenção vem primeiro.
  const resumo = fraseDasConexoes([
    ...(comLeads ? [{ nome: "WhatsApp", tom: estadoDoWhatsApp(whatsapp).tom }] : []),
    { nome: "Meta Ads", tom: estadoDoMeta(meta).tom },
    { nome: "Google Ads", tom: estadoDoGoogle(campanhasDoGoogle).tom },
    ...(comLeads ? [{ nome: "CRM", tom: estadoDoCrm(crm).tom }] : []),
  ]);

  return (
    <div className="w-full max-w-4xl">
      <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Conexões</h1>
      <section className="mb-8 mt-4 max-w-3xl">
        <p
          className={`font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl ${
            resumo.alerta ? "text-danger" : "text-ink"
          }`}
        >
          {resumo.frase}
        </p>
        {resumo.apoio ? <p className="mt-3 text-lg text-ink-soft">{resumo.apoio}</p> : null}
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {comLeads ? (
          <Cartao
            href="/ajustes/conexoes/whatsapp"
            nome="WhatsApp"
            descricao={
              whatsapp?.status === "CONNECTED"
                ? "Os contatos entram e são respondidos aqui dentro, com a origem de cada um."
                : "Conecte um número para receber e responder contatos dentro da plataforma."
            }
            cor={COR_DA_MARCA.whatsapp}
            logo={<LogoWhatsApp />}
            {...padrao(estadoDoWhatsApp(whatsapp))}
          />
        ) : (
          google
        )}

        <Cartao
          href="/ajustes/conexoes/meta"
          nome="Meta Ads"
          descricao="Sincronize campanhas, conjuntos, anúncios e investimento."
          cor={COR_DA_MARCA.meta}
          logo={<LogoMeta />}
          {...padrao(estadoDoMeta(meta))}
        />

        {comLeads ? google : null}

        {comLeads ? (
          <Cartao
            href="/ajustes/conexoes/crm"
            nome="CRM"
            descricao="Cada contato novo vai direto para o seu CRM, com a origem. No lugar de Pluga, BotConversa e n8n."
            cor="#6B5CE7"
            logo={<LogoCrm />}
            {...padrao(estadoDoCrm(crm))}
          />
        ) : null}

        {/* O Instagram vem pela mesma conexão da Meta: só entra no menu com ela em uso. */}
        <Cartao
          href={meta?.status === "CONNECTED" ? "/conteudo" : "/ajustes/conexoes/meta"}
          nome="Instagram"
          descricao="Publicações e seguidores ao lado das conversas que cada post trouxe."
          cor={COR_DA_MARCA.instagram}
          logo={<LogoInstagram />}
          {...padrao(
            meta?.status === "CONNECTED"
              ? { rotulo: "", tom: "success" as Tom, detalhe: "Aparece no menu, em Conteúdo" }
              : { rotulo: "", tom: "neutral" as Tom, detalhe: "Liga junto com a Meta Ads" },
          )}
        />
      </div>

      {/*
        Para quem já usa outro sistema de vendas. Fica abaixo das três
        conexões principais, como opção avançada: no topo, ele empurrava o
        título da página para baixo e falava de "API" com quem só queria ligar
        o WhatsApp.
      */}
      {daEquipe ? (
        <Link
          href="/ajustes/conexoes/sales"
          className="focus-ring mt-8 flex items-center justify-between gap-4 rounded-2xl border border-line/70 bg-panel/60 px-5 py-4 transition-colors hover:bg-panel"
        >
          <span>
            <span className="block text-corpo font-semibold text-ink">Vendas de outros sistemas</span>
            <span className="mt-0.5 block text-apoio text-ink-mute">
              Traga as vendas do seu CRM, da plataforma de pagamento ou do sistema da empresa.
            </span>
          </span>
          <span className="shrink-0 text-corpo font-medium text-accent">Configurar</span>
        </Link>
      ) : null}

      {/*
        O que ainda não dá para ligar. Lista simples, sem cartão nem botão:
        nada aqui é clicável, e um cartão igual aos de cima prometeria uma
        conexão que não existe.
      */}
      <section aria-labelledby="em-breve" className="mt-12 border-t border-line/60 pt-6">
        <h2 id="em-breve" className="font-display text-destaque font-semibold tracking-tight text-ink">
          Em breve
        </h2>
        <p className="mt-1 text-apoio text-ink-mute">
          Conexões que a Timeless está preparando. Nada para configurar por enquanto.
        </p>
        <dl className="mt-5 grid grid-cols-1 gap-x-10 gap-y-4 sm:grid-cols-2">
          {conexoesEmBreve(comLeads).map((c) => (
            <div key={c.nome}>
              <dt className="text-corpo font-medium text-ink-soft">{c.nome}</dt>
              <dd className="mt-0.5 text-apoio text-ink-mute">{c.oQueFaz}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

/**
 * Três situações em todas as conexões: antes eram cinco nomes ("Conectado",
 * "Em uso", "Não usado", "Não conectado", "Disponível") para duas ou três
 * coisas. O detalhe embaixo continua dizendo o específico de cada uma.
 */
const SITUACAO_DO_TOM: Record<Tom, string> = {
  success: "Funcionando",
  info: "Funcionando",
  warning: "Com problema",
  danger: "Com problema",
  neutral: "Não conectado",
};

function padrao<T extends { tom: Tom; rotulo: string }>(estado: T): T {
  return { ...estado, rotulo: SITUACAO_DO_TOM[estado.tom] };
}

function estadoDoWhatsApp(conexao: ConexaoWhatsApp | null): { rotulo: string; tom: Tom; detalhe: string } {
  if (!conexao) {
    return { rotulo: "Não conectado", tom: "neutral", detalhe: "Nenhum contato entra sem esta conexão" };
  }
  if (conexao.status === "CONNECTED") {
    const via = conexao.provider === "EVOLUTION" ? "QR Code" : "Cloud API";
    return { rotulo: "Conectado", tom: "success", detalhe: `Conectado por ${via}` };
  }
  if (conexao.status === "PENDING_QR") {
    return { rotulo: "Aguardando", tom: "warning", detalhe: "Leia o QR Code para ativar" };
  }
  return { rotulo: "Fora do ar", tom: "danger", detalhe: "Nenhum contato está entrando agora" };
}

function estadoDoMeta(conexao: ConexaoMeta | null): { rotulo: string; tom: Tom; detalhe: string } {
  // Fora de "conectada e sincronizando", a Meta conta como não usada: sem
  // alarme vermelho por uma conexão que o cliente não está usando agora.
  if (!conexao || conexao.status !== "CONNECTED") {
    return { rotulo: "Não usado", tom: "neutral", detalhe: "Conecte quando for anunciar na Meta" };
  }
  return {
    rotulo: "Conectado",
    tom: "success",
    // Quando foi a última vez importa mais que o fato de estar conectado: uma
    // conexão viva que parou de sincronizar mente do mesmo jeito.
    detalhe: conexao.lastSyncedAt ? `Sincronizado ${tempoRelativo(conexao.lastSyncedAt)}` : "Ainda não sincronizou",
  };
}

function estadoDoGoogle(campanhas: CampanhaDoGoogle[] | null): { rotulo: string; tom: Tom; detalhe: string } {
  if (campanhas === null) {
    return { rotulo: "Desconhecido", tom: "neutral", detalhe: "Não foi possível consultar agora" };
  }
  if (campanhas.length === 0) {
    return { rotulo: "Sem campanhas", tom: "neutral", detalhe: "Lance uma campanha para medir o custo" };
  }
  return {
    rotulo: "Em uso",
    tom: "success",
    detalhe: `${campanhas.length} ${campanhas.length === 1 ? "campanha registrada" : "campanhas registradas"}`,
  };
}

function estadoDoCrm(
  crm: { configurado: boolean; ativo: boolean; ultimoErro: string | null; ultimoEnvioEm: string | null } | null,
): {
  rotulo: string;
  tom: Tom;
  detalhe: string;
} {
  if (!crm?.configurado)
    return { rotulo: "Não conectado", tom: "neutral", detalhe: "Ligue para mandar os contatos ao CRM" };
  if (!crm.ativo) return { rotulo: "Desligado", tom: "neutral", detalhe: "O envio está pausado" };
  if (crm.ultimoErro) return { rotulo: "Com erro", tom: "danger", detalhe: crm.ultimoErro };
  return {
    rotulo: "Conectado",
    tom: "success",
    detalhe: crm.ultimoEnvioEm ? `Último envio ${tempoRelativo(crm.ultimoEnvioEm)}` : "Aguardando o primeiro contato",
  };
}
