# Passagem de trabalho: reestruturação do Painel Timeless

Escrito em 02/12/2026 para a próxima conta do Claude Code continuar sem
perder nada. **Leia tudo antes de mexer em qualquer coisa.**

Documentos que andam junto:

| Arquivo | Para quê |
|---|---|
| [`PROMPT_ORIGINAL.md`](PROMPT_ORIGINAL.md) | O pedido do Guilherme, com as 6 fases e as regras. É a fonte da verdade. |
| [`../FASE_1_MAPA_E_PLANO.md`](../FASE_1_MAPA_E_PLANO.md) | Mapa do repositório e o plano aprovado da Fase 1. |
| [`../metricas.md`](../metricas.md) | Glossário: a definição de cada número do painel. |
| [`../ARCHITECTURE.md`](../ARCHITECTURE.md) | Arquitetura geral. |
| [`../CI.md`](../CI.md) | CI no GitHub Actions. |
| [`../../deploy/GUIA-DO-DONO.md`](../../deploy/GUIA-DO-DONO.md) | Endereços e contas de produção. |

---

## 1. Onde estamos

| Fase | Situação |
|---|---|
| **1. Números confiáveis** | **Publicada** em 02/12/2026 às 11h03: `fase-1-numeros` entrou na `deploy-gratuito` (`ac0aeec`), e a produção confirma esse commit em `/health/versao`. Faltam os prints de antes e depois (seção 5). |
| 2. Navegação (13 abas → 5 áreas) | **Publicada** em 02/12/2026 às 11h38 (`deploy-gratuito` = `00cf71a`, confirmado em `/health/versao`). Plano e decisões em [`../FASE_2_PLANO.md`](../FASE_2_PLANO.md) (seção 7). Sem migration. As duas pendências foram resolvidas depois: o painel lateral da conversa na Fase 6, e o seletor de clientes ("Trocar de cliente" durante a visita) em 07/12/2026, sem mudar a regra de segurança da API (ver `FASE_2_PLANO.md`). |
| 3. Textos (UX writing) | **Publicada** em 02/12/2026 às 12h06 (`deploy-gratuito` = `8ad4c01`). Só o painel (Vercel) mudou: sem migration, a API não republicou. Inclui a hero do Início com 3 linhas. Feito e pendências na seção 6 de [`../FASE_3_PLANO.md`](../FASE_3_PLANO.md). |
| 4. Design premium e marca do cliente | Não começou. Precisa de plano e de OK. |
| 5. IA (Gemini) | 5A publicada em 02/12/2026 (`e556765`) e ligada no mesmo dia: chave grátis no Render, modelo `gemini-3.5-flash-lite` (o alias `-latest` dava 404), concordância de número (`340c412`). 5B (leitura de conversas) a seguir. Plano: `docs/FASE_5_PLANO.md`. |
| 6. Avisos, CRM do cliente, novo desenho e acesso do cliente | Replanejada em 07/12/2026 (`docs/FASE_6_PLANO.md`, seção 6 com as respostas). 6C Início publicada em 07/12/2026 (`deploy-gratuito` = `ef0a20d`): frase no topo, cartões "Está funcionando" e "Precisa trocar" com o caminho até o cliente, "Para hoje" com regras e IA, números em "Ver todos". Conversas, Kanban e CRM prontos na branch `fase-6-conversas` (`8f565d4` API, `d0368e8` painel), **publicados em 07/12/2026** (`deploy-gratuito` = `0257a93`, confirmado em `/health/versao`, migration aplicada): fotos do WhatsApp (só leitura, 3 dias), IA lendo as conversas a cada `IA_LEITURA_A_CADA_MIN` (padrão 20) e movendo cards só para a frente com certeza ≥ 0,75 (nunca para Cliente; venda vira "a confirmar"), gaveta da conversa no Kanban, Vendas com 3 abas, webhook para o CRM com assinatura HMAC em Ajustes > Conexões > CRM. Tem migration (`20261207100000_conversas_kanban_ia`, com `down.sql`). 6A avisos, áudios e transcrição **publicados em 07/12/2026** (`deploy-gratuito` = `7e1ccf4`, migrations aplicadas; 3 migrations com `down.sql`: `20261207200000_audio_nas_conversas`, `20261207210000_transcricao_dos_audios`, `20261207220000_avisos_por_cliente`): áudios do WhatsApp guardados (bucket `midias` do Supabase) e tocados na conversa; Gemini transcreve até 6 áudios por leitura, na mesma chamada; avisos por e-mail e WhatsApp em Ajustes > Notificações (até 5 pessoas, eventos, espera 15/30/60 min, silêncio 22h–7h com resumo de manhã); a equipe Timeless escolhe na Saúde a conta cujo WhatsApp envia os avisos. Para ligar em produção: SMTP do Gmail da Timeless no Render (senha de app colada pelo Guilherme) e conectar o número da Timeless numa conta. MCP do Meta Ads para relatórios em `docs/MCP_META_ADS_RELATORIOS.md`. Liberação do WhatsApp dos avisos por cliente (Saúde > Número dos avisos, migration `20261208100000_liberacao_dos_avisos_por_whatsapp`) e 6D acesso do cliente (papel Cliente só de leitura, área Acompanhamento com trilhas Tráfego, Site e Instagram; migration `20261208110000_acompanhamento_do_cliente`; ver `docs/FASE_6_PLANO.md` seção 8) publicadas em 07/12/2026. Desde 07/12/2026 o Guilherme liberou publicar e seguir de fase sem pedir OK. 6C nas outras abas publicada em 07/12/2026: cartões "Está funcionando" e "Precisa trocar" no topo de Anúncios; frase no topo de Vendas confirmadas, Conteúdo e Conexões; no Início a frase vem sempre primeiro (blocos personalizados descem para o fim; sem WhatsApp medindo, frase do investimento). Ajustes > Conexões ganhou a lista "Em breve" (TikTok Ads, Google Meu Negócio, agenda, pagamento, RD Station/HubSpot, Planilhas; agenda, pagamento e CRM somem para presença local). Pausar e ativar campanha do Google Ads: **adiado** pelo Guilherme em 07/12/2026. O acesso já existe (projeto `timeless-painel` no nível Exploração, OAuth de contato@timeless.lat; `GOOGLE_ADS_CLIENT_ID`, `GOOGLE_ADS_CLIENT_SECRET`, `GOOGLE_ADS_REFRESH_TOKEN` e `GOOGLE_ADS_LOGIN_CUSTOMER_ID` no Render; developer token não é mais exigido). Código de pausar e ativar escrito em 07/12/2026 (`apps/api/src/integrations/google/controle`, botão na tabela de métricas técnicas de Anúncios, só `ad.manage`, histórico e Auditoria). Falta vincular as contas dos clientes à conta administradora 519-998-3766 e testar uma chamada real. Fase 6 concluída. |
| Revisão de design (08/12/2026) | Os 39 itens de `REVISAO_DE_DESIGN.md` aplicados na branch `revisao-de-design` e publicados (`deploy-gratuito` = `34ff1e4`). Cabeçalho e larguras únicos, mesmo seletor de período, um nome por etapa, Ajustes em um nível, link curto de entrada `/entrar/<apelido>`, Seu perfil com nome editável. Fundos de atenção e de erro agora neutros (pedido do Guilherme: nada de caixa marrom). Fica com ele: item 35 (logo de produção e quais estilos manter). Referência do Fivebot em `REFERENCIA_FIVEBOT.md`: as seis ideias foram implementadas e publicadas em 08/12/2026 (`deploy-gratuito` = `423e5fe`, sem migration). |
| Ideias do Fivebot (08/12/2026) | Card do mês para baixar (Acompanhamento, rota `/api/card-do-mes?mes=AAAA-MM`, PNG 1080x1350 com a marca); mapa de Links com a cor da etapa mais avançada por estado e cidade; simulador de verba em Anúncios > Verba (taxas reais do período, aviso de que não é promessa); lembrete de retorno (`POST /leads/:id/retorno`, hora no início do expediente do cliente, aviso `retorno` em Ajustes > Notificações, etiqueta "Retomar hoje"/"Retorno atrasado" na lista de conversas; nada é enviado ao contato); rótulo com ponto (`components/ui/rotulo-da-secao.tsx`); pergunta à IA no centro do Início. |
| 7. Início novo e a Sky | Plano em [`../FASE_7_PLANO.md`](../FASE_7_PLANO.md). **7A e 7B publicadas em 08/12/2026** (branch `fase-7-sky`, `deploy-gratuito` = `13e5367`, confirmado em `/health/versao`, CI verde, Vercel pronta). Migration `20261208120000_sky` (com `down.sql`): `organizations.sky` (JSONB com personalização, peças ganhas, avisos vistos e contadores) e a tabela `dias_de_uso`. API: `GET/PATCH /sky` (o PATCH recusa peça trancada com 403 `PECA_TRANCADA`; só `settings.manage`), `GET /sky/conquistas` (17 metas calculadas com dados reais; peça ganha nunca volta a trancar), `POST /sky/avisos-vistos`, `POST /sky/registro` (download do card do mês). Visita da equipe Timeless não marca dia de uso. O retorno marcado num lead conta para a meta de retornos. `chat.service` usa nome, jeito de responder e tratamento da Sky. Web: Início novo em `dashboard/inicio/inicio-novo.tsx` (mesa com dither, jornada com partículas e maior perda, pergunta à Sky, O que fazer, gráficos em SVG próprio); Sky em `components/sky/` e `lib/sky/desenho.ts`; gaveta "A sua Sky". A API passou a mandar `gastoDiario` no overview. **7C (voz Fish Audio) espera a `FISH_AUDIO_API_KEY`.** |

A Fase 1 entregou:
- a camada única de métricas (`apps/api/src/metricas/`, `GET /api/metricas?de&ate`);
- a origem do contato (`Lead.origem`) e o botão "Não é lead";
- um período global para todas as abas;
- a Meta como "Não usado" quando não está conectada;
- os bugs do item 1.5;
- o teste de aceite `apps/api/test/mesmos-numeros.e2e-spec.ts`;
- o glossário e os 3 testes e2e antigos corrigidos.

Última verificação completa, na própria branch:

| | Resultado |
|---|---|
| API: build | ok |
| API: lint | 0 erros |
| API: unitários | 1.267 passaram |
| API: e2e | 258 passaram |
| Web: tipos e lint | ok |
| Web: jest | 318 passaram |
| Web: build | ok |

(Rodada da Fase 7, em 08/12/2026, na branch `fase-7-sky`.)

O e2e `admin.e2e-spec.ts` falhou uma vez numa rodada completa e passou nas três seguintes: é intermitente.

---

## 2. Regras que não se quebram

Do pedido do Guilherme (íntegra em `PROMPT_ORIGINAL.md`):

1. **Plano por fase, e espera o "ok" dele antes de executar.** Pergunte as dúvidas todas de uma vez, em perguntas objetivas.
2. **Banco:** trabalhe só no banco local. **Nunca** rode migration, seed ou script destrutivo na produção sem pedir. Toda migration é reversível: um `down.sql` ao lado (veja `apps/api/prisma/migrations/20261202220000_origem_do_contato/`).
3. **Credenciais:** nada de chave no código. Tudo vai no `.env`, com o `.env.example` atualizado.
4. **Uma branch por fase** (`fase-2-navegacao`, `fase-3-textos`…), com commits pequenos e mensagens claras em português.
5. **Testes:** toda métrica nova ou alterada ganha teste de unidade com casos de borda: zero, sem origem, período vazio e troca de período.
6. **Ao fim de cada fase:** build, lint e testes; conferir tela por tela no navegador; mostrar prints de antes e depois.
7. **Meta fora do escopo:** não conectar, não depurar.
8. **Textos** em português do Brasil, tom profissional, sem cara de feito por IA: sem exclamação, sem emoji, sem frase genérica.

Combinados com o Guilherme ao longo do trabalho:

- **Nada vai para o GitHub nem para a produção sem um OK explícito dele**, a cada vez ("pode subir").
- **Nunca rodar `prisma migrate diff --shadow-database-url`** contra o banco local: isso já zerou o banco uma vez. `prisma migrate reset` também só com o consentimento dele.
- **Nenhuma cópia dos dados da Quezado** para o banco local sem ele dizer "pode copiar".
- **Não desconectar o WhatsApp** de nenhum cliente. Publicar a API reinicia o WhatsApp, que religa sozinho; o aviso de queda só sai depois de 5 minutos.
- **Mensagem no grupo de WhatsApp dos advogados** só depois de "pode enviar", toda vez.
- **Sem imagens geradas por IA.**
- **Hero do Resumo:** ele **reprovou** o funil 3D e a "frase do mês". Fica a hero antiga até ele decidir. Atenção: a Fase 4 do pedido fala em "funil vivo" com partículas, então é preciso perguntar antes (ver Fase 4).
- **Decisões já tomadas:**
  - "cliente" = agendou ou fechou;
  - "contato existente" só é marcado à mão;
  - "esperando resposta" = mais de 30 minutos.
- Senhas e `DATABASE_URL` de produção, quem cola é o Guilherme; o Claude não digita.

---

## 3. Rodar na máquina

Pasta: `~/LESS 🫯/Softwares Desenvolvidos/tintim-clone-main` (monorepo pnpm).

Partes do repositório:
- `apps/api`: NestJS + Prisma, prefixo `/api`, porta 3001. Também roda o motor do WhatsApp (Baileys) e as filas.
- `apps/web`: Next.js 15, porta 3000. As telas são server components que chamam a API com `apiFetch`.
- `apps/admin`: painel da equipe.
- `packages/`: código compartilhado.

```bash
docker compose up -d
```
Isso sobe o Postgres em `localhost:5433` (banco `tintim`) e o Redis em `localhost:6380`.

O `.env` fica na raiz e aponta para o banco local. Ele não vai para o git. Para carregar o `.env` num terminal, dentro de `apps/api` ou `apps/web`:
```bash
set -a && . ../../.env && set +a
```

No app do Claude Code, as configurações de pré-visualização ficam em `~/LESS 🫯/.claude/launch.json`:
- `tracking-api-local`: **não recarrega sozinha**; reinicie depois de mexer na API.
- `tracking-web-local`.

O login de demonstração é `demo@demonstracao.local`, com a senha do seed (`apps/api/prisma/seed-demo.ts`).

Comandos:
```bash
cd apps/api && npx jest                                   # unitários da API
cd apps/api && npx jest --config ./test/jest-e2e.json     # e2e: schema "test" isolado no banco local
cd apps/api && npx eslint "{src,test}/**/*.ts"
cd apps/api && npx nest build
cd apps/web && npx tsc --noEmit && npx jest && npx next lint && npx next build
```
- Os testes de Redis e de notificações só passam com o `.env` carregado.
- `next build` escreve no mesmo `.next` do servidor de dev: reinicie a pré-visualização web depois.

Armadilhas:
- No zsh, `--include=*.ts` sem aspas quebra o comando inteiro. Use aspas.
- Escrever arquivos no repositório e chamar `curl` em `localhost` pede para rodar o comando fora do sandbox.
- Arquivo com `"use client"` não pode exportar função usada pelo servidor: o Next troca a função por uma referência de cliente.
- Data: o painel usa dias civis de Brasília. Gasto é gravado à meia-noite UTC do dia (`diasDoGasto`). Não use `toISOString()` para descobrir "hoje".

---

## 4. Produção e como publicar

| Peça | Onde | Detalhe |
|---|---|---|
| Painel dos clientes | Vercel, projeto `tracking-timeless` | https://tracking-timeless.vercel.app |
| Admin da equipe | Vercel, projeto `tracking-timeless-admin` | https://tracking-timeless-admin.vercel.app |
| API + WhatsApp + filas | Render (grátis), serviço `tracking-api` | https://tracking-api-z557.onrender.com, blueprint `render.yaml` |
| Redis | Render (keyvalue) | |
| Banco | Supabase "tracking-timeless" (Vercel → Storage) | |
| Despertador | pg_cron `manter-api-acordada` no Supabase | chama `/health` a cada 5 min |

O repositório é `github.com/guikstro/testes-timeless`, com login GitHub `guikstro`.

### Quem publica o quê

**Produção sai da branch `deploy-gratuito`.** Todo push nela publica sozinho:
- **Vercel:** painel e admin, em 2 a 5 minutos.
- **Render:** a API, em 5 a 10 minutos. Só republica quando muda `apps/api/**`, `packages/**` ou os arquivos de pacote (`buildFilter` no `render.yaml`).
- **Migrations:** o Render aplica as pendentes antes de subir (`npm run start:render`, `apps/api/scripts/migra-no-render.mjs`). Ou seja, **um push com migration altera o banco de produção**. Isso exige o OK do Guilherme, dito com essas palavras.

Hoje `origin/deploy-gratuito` traz a Fase 6 inteira; confira o commit em `/health/versao`.

### Passo a passo para publicar uma fase (só depois do "pode subir")

```bash
cd "~/LESS 🫯/Softwares Desenvolvidos/tintim-clone-main"
git status                                   # limpo? (docker-compose.override.yml é local, fica fora)
git fetch origin
git checkout deploy-gratuito
git pull --ff-only origin deploy-gratuito
git merge --no-ff fase-1-numeros -m "Fase 1: números confiáveis"
# rode de novo build, lint e testes aqui, com o merge feito
git push origin deploy-gratuito
git checkout fase-1-numeros                  # volte para a branch de trabalho
```

Antes do push, conte ao Guilherme:
- se há migration (na Fase 1: `20261202220000_origem_do_contato`, que cria `Lead.origem` e o "fora das métricas", e preenche a origem a partir das atribuições);
- que a API vai reiniciar e o WhatsApp vai cair por alguns minutos.

Depois do push, confira:
1. Na Vercel → projeto → Deployments, o último deve estar "Ready".
2. No Render → `tracking-api` → Events, o deploy deve estar "live".
3. Rode `curl https://tracking-api-z557.onrender.com/health/versao`: deve mostrar o commit novo.
4. Abra o painel, entre e passe pelas telas: Resumo, Funil, Links, Campanhas, Verba e Relatório.
5. Em Conexões, o WhatsApp da Quezado deve voltar a "conectado".

**Se der errado:** reverta com `git revert -m 1 <commit do merge>` e faça push. Uma migration só se desfaz com o `down.sql` dela, aplicado à mão, com o OK do Guilherme e um backup antes (`docs/BACKUP.md`).

### GitHub Actions
- `ci.yml` roda em todo push e PR: lint, tipos, testes, e2e, build e fumaça.
- `producao.yml` roda quando a `main` muda: espera o Render publicar e confere a produção de fora.
- A produção hoje sai da `deploy-gratuito`, e não da `main`. Ver `docs/CI.md`.

---

## 5. Pendências da Fase 1

1. **Prints de antes e depois.**
   - "Antes": suba `deploy-gratuito` numa pasta à parte (`git worktree add ../antes deploy-gratuito`).
   - "Depois": `fase-1-numeros`.
   - Telas: Resumo, Meu painel, Relatório, Funil, Vendas, Links, Campanhas, Verba e Conexões, com os dados de demonstração e o período "Mês anterior" (novembro).
2. **OK para publicar.** Ele precisa liberar a migration na produção.
3. **Conferência com os dados reais da Quezado:** só com "pode copiar". Uma consulta de leitura na produção confirmaria a conta dos R$ 753 (`FASE_1_MAPA_E_PLANO.md`, seção 2).
4. **Casos conhecidos**, anotados em `docs/metricas.md`:
   - a aba Vendas (`/sales/analytics`) filtra só por `occurredAt` e não tira contatos fora das métricas;
   - a tabela de campanhas não conta como "qualificado" quem pulou direto para reunião.

---

## 6. Fases que faltam: o que fazer em cada uma

O texto completo está em `PROMPT_ORIGINAL.md`. Abaixo vai o que já existe no
código e o que perguntar. **Cada fase começa com um plano escrito em
`docs/FASE_N_PLANO.md` e espera o OK.**

### Fase 2: navegação (13 abas → 5 áreas)

As 5 áreas pedidas:

| Área | O que entra |
|---|---|
| **Início** | Resumo e Meu painel fundidos, com o botão "Personalizar". |
| **Vendas** | Kanban com a conversa num painel lateral, e as visões Lista, Conversas, Vendas confirmadas e A confirmar. |
| **Anúncios** | Campanhas + Verba numa tela, com Links como sub-seção. |
| **Conteúdo** | Instagram, escondido sem Meta. |
| **Ajustes** | Conexões, Marca, Negócio, Equipe, Notificações, Segurança e Auditoria. |

Também entram:
- o Relatório pelo Início, com um botão "Gerar relatório";
- um seletor de clientes no topo para o gestor;
- uma visão multi-cliente;
- redirecionar as rotas antigas.

O que já existe:
- O menu está em `apps/web/src/lib/secoes.ts` (seções e abas, com o filtro por permissão e `metaEmUso`), mais `app-nav.tsx` e `abas-da-secao.tsx` em `apps/web/src/app/(app)/`.
- As telas atuais ficam em `apps/web/src/app/(app)/`: `dashboard` (Resumo; `meu-painel` é a rota irmã), `leads` (kanban), `conversas`, `vendas`, `campanhas`, `verba`, `links`, `instagram`, `relatorio`, `integrations`, `equipe`, `settings`, `notifications`, `inicio`.
- O modo "Dentro do cliente / Encerrar visita" está em `impersonation-banner.tsx`. Ele fica como está.
- O Meu painel arrastável está em `dashboard/meu-painel/painel-arrastavel.tsx`. É a base do "Personalizar".

Cuidados:
- Use os `redirects` do `next.config.ts`, ou páginas que chamam `redirect()`, para não quebrar links salvos.
- O período global (`?periodo` ou `?de&ate` mais o cookie) precisa continuar passando entre as áreas.

Perguntas para o Guilherme:
- O painel lateral da conversa abre por cima do kanban ou divide a tela?
- A visão multi-cliente fica no admin ou no painel?

### Fase 3: textos

**Estado (02/12/2026):** publicada às 12h06 (`8ad4c01`). O que foi feito e o que ficou de fora estão na seção 6 de `docs/FASE_3_PLANO.md`.

- Varra todas as strings e centralize em `apps/web/src/lib/copy/pt-BR.ts`.
- Monte a tabela antes/depois e mande ao Guilherme **antes de aplicar**.

O que já existe:
- vocabulário por tipo de negócio (commit `d35bbf0`, "contrato / paciente / pedido");
- `contagem()` para os plurais (`apps/web/src/lib/plural.ts`);
- `periodoNaFrase()` (`lib/periodo-global-calculo.ts`).

A comparação "−19% vs. período anterior" precisa do período anterior em cada número: `periodoEquivalente` já existe em Campanhas.

### Fase 4: design premium e marca do cliente

O pedido:
- direção editorial (Linear, Mercury, Stripe, Attio);
- Framer Motion respeitando `prefers-reduced-motion`;
- Lighthouse ≥ 85 no Início;
- o Início na ordem saúde → dinheiro → urgência → o que fazer → verba → gráfico;
- Ajustes → Marca: logo, foto, cor com contraste AA, estilos Editorial/Tech/Quente e modo claro/escuro por usuário.

O que já existe:
- `docs/DESIGN_SYSTEM.md`;
- `organization.logoUrl` e `brandColor`;
- a Verba com saldo por conta (`ad_top_ups`, Google = recargas − gasto).

**Pergunte antes** sobre o "funil vivo" 3D: ele reprovou o funil 3D da hero em 02/12. O mapa de cidades dos cliques já tem dado (cidade e estado por clique, sem IP).

Plano e respostas dele: `docs/FASE_4_PLANO.md`. Dividida em 4A → 4B → 4C, cada uma com o seu "pode subir".
- **4A publicada em 02/12/2026** (`deploy-gratuito` = `58e6dc3`): Início na nova ordem, comparação com o período anterior (API devolve `metricasAnteriores` e `dailyAnterior`), "O que fazer" (`lib/inicio/o-que-fazer.ts`), gráfico com o anterior tracejado e o caminho até virar cliente em fluxo 2D (`dashboard/inicio/fluxo.tsx`), no lugar do funil 3D. Framer Motion instalado.
- **4B publicada em 02/12/2026** (`deploy-gratuito` = `9145a5a`): mapa dos estados e ranking de cidades em Links (`anuncios/links/cidades.tsx`; API manda `locais`, `estados`, `semLocal`), Kanban estilo Attio, número do Início contando, pulso na espera, aviso de venda animado, transições em 200 ms. Lighthouse do Início: 93 celular, 94 computador (detalhes em `docs/FASE_4_PLANO.md`, seção 6).
- **4C publicada em 02/12/2026** (`deploy-gratuito` = `63975dc`): logos e fotos no Supabase Storage (bucket privado `uploads`, `SUPABASE_URL` e `SUPABASE_SERVICE_KEY` no Render), foto de perfil, tema salvo por usuário, 3 estilos (Tech, Editorial, Quente) em Ajustes → Aparência, login e convite com a marca do cliente (`/login?marca=<id>`). Migration `20261203100000_marca_do_cliente` com `down.sql`. Detalhes em `docs/FASE_4_PLANO.md`, seção 7. Fase 4 concluída; próxima é a Fase 5 (IA).
- **Depois da 4C:** a logo de produção precisa ser enviada de novo (a anterior se perdeu no disco do Render), e ele escolhe quais estilos manter.

### Fase 5: IA (Gemini)

O que já existe:
- `apps/api/src/assistente/busca.service.ts` chama a Gemini por `fetch` (`GEMINI_API_KEY`, `GEMINI_MODELO`, padrão `gemini-2.5-flash`), com os números da camada única;
- a detecção de venda existe (vendas `POSSIBLE` e `PROBABLE` com evidência, em `apps/api/src/sales` e `classification`);
- o campo `Lead.origemSugerida` já foi criado na Fase 1, sem nada ligado.

O pedido:
- uma camada de provedor (`lib/ai/provider.ts`, `@google/genai`);
- custo e tokens por cliente, com limite mensal;
- chat com function calling sobre `/metricas` (nunca inventa número);
- kanban movido pela IA com o selo "desfazer";
- venda "A confirmar" com o trecho da conversa;
- origem sugerida;
- relatório no formato Observação → Interpretação → Impacto → Decisão;
- recomendações do Início.

A IA sugere e o humano confirma. Toda ação da IA vai para a Auditoria.

**`GEMINI_API_KEY` ainda não está no `.env.example`:** inclua a variável no começo da fase.

### Fase 6: conexões e controle de campanha

O que já existe:
- O Google Ads chega hoje por **script do Google Ads** (`apps/api/src/integrations/google/script/`, scriptId 12588555), e não pela API.
- Já existe um controle para pausar e ativar anúncios da Meta (`/controle-de-anuncios/...`). Ele serve de modelo para o modal e para a Auditoria.
- A recarga da Verba já existe (`ad_top_ups`).
- O alerta de espera tem base nas notificações (`apps/api/src/notifications`).

O pedido:
- uma grade de conexões com indicador de saúde;
- **pausar e ativar campanha do Google Ads** pela Google Ads API, só para gestor/admin, com modal e Auditoria;
- a recarga simplificada para 1 campo, com dias restantes = saldo ÷ média dos últimos 7 dias e aviso quando faltarem menos de 5 dias;
- o alerta de espera por push e, opcional, por WhatsApp.

**Pergunte antes:** pausar pela Google Ads API exige um developer token aprovado e OAuth da conta (`GOOGLE_OAUTH_CLIENT_ID/SECRET` já estão no `.env.example`). Sem isso, a alternativa é o script pausar a campanha na próxima execução.

---

## 7. Como a próxima conta deve começar

1. Leia este arquivo, `PROMPT_ORIGINAL.md`, `../metricas.md` e `../FASE_1_MAPA_E_PLANO.md`.
2. Rode `git log --oneline deploy-gratuito..fase-1-numeros` e `git status` para conferir o estado.
3. Suba o Docker e as duas pré-visualizações, e entre com o login de demonstração.
4. Pergunte ao Guilherme o que vem primeiro: os prints e a publicação da Fase 1, ou o plano da Fase 2.
