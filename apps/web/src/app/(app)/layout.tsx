import { redirect } from "next/navigation";
import { podeVer } from "@/lib/areas";
import { temLeads } from "@/lib/foco";
import { AcessoProvider } from "@/components/acesso";
import { ToastProvider } from "@/components/ui/toast";
import { ApiRequestError } from "@/lib/api-client";
import { sessaoAtual, SessaoAtual } from "@/lib/sessao";
import { BrandStyle } from "@/components/brand-style";
import { EstiloStyle } from "@/components/estilo-style";
import { TemaDaConta } from "@/components/tema-da-conta";
import { LivingBackground } from "@/components/living-background";
import { AppNav } from "./app-nav";
import { ImpersonationHairline } from "./impersonation-banner";
import { AppMain } from "./app-main";
import { BarraDePerguntas } from "@/components/assistente/barra-de-perguntas";
import { ConnectionStatus } from "./connection-status";
import { conexaoDoWhatsApp } from "@/lib/conexao-do-whatsapp";
import { NotificationProvider } from "@/components/notifications/notification-provider";
import { NotificationToasts } from "@/components/notifications/notification-toasts";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { OrgLogo } from "@/components/ui/logo";
import { SkyProvider } from "@/components/sky/sky-provider";
import { apiFetch } from "@/lib/api-client";
import type { SkyDaConta } from "@/lib/sky/tipos";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let session: SessaoAtual;
  try {
    session = await sessaoAtual();
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) {
      redirect("/login");
    }
    throw error;
  }

  /*
    A faixa do topo mostra o estado da conexão, então ele é buscado aqui. O
    try/catch não é zelo excessivo: sem ele, uma falha nesta consulta derruba
    o layout inteiro, e o app ficaria inacessível por causa de um indicador.
  */
  // Na área da Timeless o WhatsApp que importa é o de cada cliente, não o da própria conta.
  const areaDaTimeless =
    Boolean(session.user.platformRole) && !session.impersonating;
  // Quem é só presença local não tem WhatsApp no sistema: a faixa não diria nada a ele.
  const mostraWhatsApp = !areaDaTimeless && temLeads(session.organization.foco);
  const conexao = mostraWhatsApp ? ((await conexaoDoWhatsApp()) ?? null) : null;
  // A Sky da conta (Fase 7B). Pedir a Sky também marca o dia de uso na API.
  // Sem ela (permissão, API fora), fica a Sky padrão: é enfeite, não trava a tela.
  const sky = areaDaTimeless
    ? null
    : await apiFetch<SkyDaConta>("/sky").catch(() => null);

  return (
    <NotificationProvider>
      <AcessoProvider areas={session.areas}>
        <ToastProvider>
          <SkyProvider
            inicial={sky}
            brandColor={session.organization.brandColor}
            podeMudar={session.capacidades.includes("settings.manage")}
          >
            <div className="flex min-h-screen flex-col">
              {/* Não empurra nada: o fio flutua sobre a borda da janela. */}
              {session.impersonating ? <ImpersonationHairline /> : null}

              <BrandStyle brandColor={session.organization.brandColor} />
              <EstiloStyle estilo={session.organization.estilo ?? null} />
              <TemaDaConta tema={session.user.tema} />
              <LivingBackground />

              <div className="flex flex-1">
                <AppNav
                  organizationName={session.organization.name}
                  logoUrl={session.organization.logoUrl}
                  // Só na sessão própria do operador: de dentro de um cliente, o
                  // caminho de volta é o botão "Sair do cliente".
                  showAdmin={areaDaTimeless}
                  socio={session.user.platformRole === "ADMIN"}
                  impersonating={session.impersonating}
                  areas={session.areas}
                  foco={session.organization.foco}
                  metaEmUso={Boolean(session.metaEmUso)}
                  soAcompanha={Boolean(session.soAcompanha)}
                  usuario={{
                    nome: session.user.name,
                    avatarUrl: session.user.avatarUrl,
                  }}
                />
                <main className="min-w-0 flex-1 pb-20 md:pb-0">
                  {/*
            Faixa fina no topo, grudada: o sino precisa estar visível de
            qualquer tela, porque o lead chega enquanto o operador está em
            outro lugar do sistema. Sem fundo sólido ela deixaria o conteúdo
            passar por baixo ao rolar.
          */}
                  {/*
            Faixa fina no topo, grudada. Antes gastava cinquenta e três pixels
            para carregar um sino e nada mais; agora tem quarenta e cinco e
            diz se o WhatsApp está no ar, que é o sinal que decide se leads
            estão entrando.
          */}
                  <div
                    data-imprimir="esconder"
                    className="sticky top-0 z-30 flex h-[var(--faixa-do-topo)] items-center justify-end gap-1 border-b border-line/60 bg-canvas/80 px-4 backdrop-blur-xl sm:px-6"
                  >
                    {/*
              Ambos à direita, e não o estado à esquerda: a barra lateral
              expande sobre este canto, e um indicador que some quando o mouse
              passa no menu não serve como sinal permanente.
            */}
                    {/* No celular o menu lateral some: a logo do cliente fica aqui, para dizer onde se está. */}
                    <span
                      className="mr-2 flex min-w-0 shrink items-center gap-2 md:hidden"
                      title={session.organization.name}
                    >
                      <OrgLogo
                        name={session.organization.name}
                        logoUrl={session.organization.logoUrl}
                        className="h-7 w-7 shrink-0 rounded-lg text-apoio"
                      />
                      <span className="max-w-[6.5rem] truncate font-display text-apoio font-semibold text-ink">
                        {session.organization.name}
                      </span>
                    </span>
                    {!podeVer(session.areas, "/vendas/conversas") ? null : (
                      <BarraDePerguntas />
                    )}
                    {!mostraWhatsApp ? null : (
                      <ConnectionStatus
                        conexao={conexao}
                        podeAbrir={podeVer(session.areas, "/ajustes/conexoes")}
                      />
                    )}
                    <NotificationBell />
                  </div>

                  {/* `key` na rota faz a entrada tocar a cada navegação, em vez de só
              na primeira montagem do layout. */}
                  <AppMain
                    acesso={
                      areaDaTimeless
                        ? null
                        : {
                            areas: session.areas,
                            foco: session.organization.foco,
                            impersonating: session.impersonating,
                            metaEmUso: Boolean(session.metaEmUso),
                            soAcompanha: Boolean(session.soAcompanha),
                            capacidades: session.capacidades,
                          }
                    }
                  >
                    {children}
                  </AppMain>
                </main>
              </div>

              <NotificationToasts />
            </div>
          </SkyProvider>
        </ToastProvider>
      </AcessoProvider>
    </NotificationProvider>
  );
}
