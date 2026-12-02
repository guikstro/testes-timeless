# Fase 1: mapa do repositório e plano

Data: 02/12/2026. Escopo: números confiáveis. Nada aqui foi executado ainda.

---

## 1. Mapa do repositório

Monorepo pnpm com duas aplicações:

- **apps/api**: NestJS + Prisma + Postgres (Supabase) + Redis.
  - Hospedagem: Render, branch `deploy-gratuito`.
  - Também roda o motor do WhatsApp (Baileys) e os jobs de sincronização.
- **apps/web**: Next.js 15 (App Router), hospedagem na Vercel.
  - As telas são *server components* que chamam a API com `apiFetch`.

### 1.1 Onde cada número é calculado hoje

Este é o problema central: **cada tela tem a própria conta.**

| Tela | Endpoint | Onde está a conta | Base de "contato" | Base de "venda" |
|---|---|---|---|---|
| Resumo | `GET /analytics/overview?days` | `api/src/analytics/analytics.service.ts` (`overview`) + `overview-aggregation.ts` (`aggregateTotals`, `virouCliente`) | leads com `firstContactAt` no período | lead com `Sale` **confirmada** |
| Meu painel | `/analytics/overview` + `GET /painel` (assistente/painel.service) | widgets montados no web a partir do overview + cálculos próprios em alguns blocos | idem, mas há blocos com outra base (a verificar bloco a bloco) | idem |
| Relatório | `/analytics/overview` + `GET /campaigns/investimento?days` + `/presenca-local` | `campaigns.service.ts` (`investimentoNoPeriodo`) | overview | overview |
| Funil (kanban) | `GET /leads?…` | `leads.service.ts` | **todos os leads, sem período** | `Lead.status = WON` |
| Vendas | `/api/sales/*` → `sales.service.ts` | tabela `Sale` por status (POSSIBLE / PROBABLE / CONFIRMED / REJECTED / CANCELLED) | — | registros `Sale` |
| Links | `GET /tracking-links/funil?days`, `/:id/analise` | `tracking-links/analise-de-cliques.service.ts` | lead atribuído ao clique | `Lead.status = WON` |
| Campanhas | `GET /analytics/campanhas?de&ate` | `analytics/campaign-performance.ts` + web `lib/campanhas/resultado.ts` | lead atribuído à campanha | `Sale` confirmada |
| Verba | `GET /analytics/anuncios?de&ate`, `/verbas/*` | `desempenho-por-anuncio.ts`, `budgets.service.ts` | lead atribuído ao anúncio | `Sale` confirmada |
| Presença local | `GET /presenca-local?days` | `presenca-local/calculo.ts` | — | — |
| Esperando resposta | `GET /conversations?status=awaiting` | `conversations/caixa-de-entrada.ts` | **todas as conversas, sem período** | — |
| IA (⌘K) | `assistente/*` | consulta própria ao banco | própria | própria |

### 1.2 Como o período funciona em cada tela

| Tela | Período |
|---|---|
| Resumo, Meu painel, Relatório, Links, Instagram | **Últimos N dias**: Hoje, 7, 30 ou 90. Fica no cookie `timeless_periodo`, e `?days=` tem prioridade |
| Campanhas, Verba | **Mês do calendário** (`?de&ate`), padrão = mês atual |
| Funil (kanban), Conversas, "esperando resposta" | **Sem período** |
| Vendas | Filtros próprios, sem ligação com o período global |

### 1.3 Modelo de dados (o que importa para as métricas)

- **Lead**: um por telefone por organização.
  - Status: `NEW → IN_PROGRESS → QUALIFIED → MEETING_SCHEDULED → WON`.
  - Datas: `firstContactAt`, `qualifiedAt`, `meetingScheduledAt`, `wonAt`, `disqualifiedAt` ("Descartar").
  - **Não existe campo de origem** nem de "não é lead" / "contato existente".
- **Attribution** (0 ou 1 por lead): `method` = `CTWA_REFERRAL` (anúncio da Meta), `TRACKING_LINK` (nosso link) ou `NONE`. Aponta para o `TrackingClick`.
- **Conversation / Message**: conversa do WhatsApp ligada ao lead.
- **Sale**: venda detectada ou importada.
  - Status: `POSSIBLE` ("com dúvida"), `PROBABLE` ("a confirmar"), `CONFIRMED`, `REJECTED`, `CANCELLED`.
  - Tem evidência e valor.
- **Campaign / AdSpend / AdInsight**: campanha por plataforma (`META` | `GOOGLE`), gasto diário e entrega por anúncio.
- **TrackingLink / TrackingClick**: links e cliques (agora com cidade).
- **WhatsAppConnection**: tem `connectedAt`. É o candidato a "data de entrada do cliente".

---

## 2. Por que os números divergem (diagnóstico)

| Divergência | Causa |
|---|---|
| Investido: R$ 753,25 (Relatório), R$ 338 (Presença local) e R$ 88 (Campanhas/Verba) | São três bases diferentes. O **Relatório** soma **Meta + Google** nos **últimos 30 dias** (`investimentoNoPeriodo` não filtra plataforma). A **Presença local** só conta o **Google**, nos 30 dias. **Campanhas e Verba** usam o **mês corrente** (1 e 2 de dezembro). A diferença 753 − 338 ≈ R$ 415 é gasto da **Meta** no fim de novembro. Vou confirmar com uma consulta **só de leitura** na produção, com o seu OK. |
| 248 "cliques nos anúncios" × 5 cliques reais nos Links | O 248 é o clique que o **Google** contou no anúncio, e esse clique vai para a página, não para o nosso link. O 5 é o clique no **link rastreável**. São métricas diferentes com o mesmo nome. |
| Vendas: 21 (aba Vendas), 40 (coluna do Funil) e 5 (Links) | A aba Vendas conta registros `Sale`. A coluna do Funil conta `Lead.status = WON` de **todos os tempos**. Os Links contam `WON` só dos leads atribuídos ao link. O Resumo usa ainda uma quarta base: lead do período com `Sale` confirmada. |
| "26 em conversa", "74 esperando" e "Em atendimento = 0" | "Em conversa" = leads do período com status `IN_PROGRESS` ou `QUALIFIED`. "Esperando" = conversas de **todos os tempos** em que a última mensagem é do contato. A coluna "Em atendimento" só se move quando a resposta sai **pelo painel**; resposta dada pelo celular não move o card. |
| R$ 84 por conversa com 1 de 9 identificada | O custo divide o gasto por **todas** as conversas, inclusive as orgânicas. |
| "0 conversas" × "a Meta registrou 8" | Leads atribuídos por nós × `conversasIniciadas` informadas pela Meta. As 8 não carregaram o token ou o `ctwa_clid`. |
| Clientes: 29 (Resumo) × 8 ou 26 (Meu painel) | Blocos do Meu painel com base própria. Vou listar bloco a bloco na execução. |

---

## 3. Plano da Fase 1

Branch: `fase-1-numeros`, criada a partir de `deploy-gratuito`. Nada vai para produção sem o seu OK.

**Passo 1: a camada única de métricas** (`apps/api/src/metricas/`)
- Um serviço com uma função por métrica do glossário: `cliquesNoAnuncio`, `chegouAoWhatsApp`, `conversas`, `conversasDeAnuncio`, `conversasDiretas`, `clientes`, `vendasConfirmadas`, `vendasAConfirmar`, `investido`, `custoPorConversa` e `custoPorCliente`.
- Todas recebem `(organizationId, periodo: {de, ate}, filtros?)`.
- As funções puras ficam separadas do Prisma para dar teste unitário.
- O endpoint `GET /metricas?de&ate` devolve o pacote completo.

**Passo 2: origem do contato**
- Migration **reversível**: o Prisma não gera *down*, então cada migration ganha um `down.sql` ao lado.
  - `Lead.origem` (`anuncio | link_rastreavel | organico_direto | desconhecido`).
  - `Lead.foraDasMetricas` (bool) e `Lead.motivoForaDasMetricas` (`nao_e_lead | contato_existente | arquivado`).
- Preenchimento a partir da `Attribution` existente: `CTWA_REFERRAL` → anuncio, `TRACKING_LINK` → link_rastreavel, `NONE` → organico_direto.
- A regra de `contato_existente` depende de uma decisão sua (pergunta 2).
- Botão **"Não é lead"** no card e na conversa, com desfazer e registro em Auditoria.
- Ponto preparado para a origem sugerida pela IA: o campo `origemSugerida` com o selo, sem nada ligado ainda.

**Passo 3: as telas passam a ler da camada única**
- Telas: Resumo, Meu painel, Relatório, Funil (coluna Vendas = vendas confirmadas), Vendas, Links, Campanhas, Verba, Presença local e IA.
- "Investido" passa a respeitar plataforma e período. Gasto da Meta com conexão inativa só entra se houver dado no próprio período.
- O número principal e o custo por conversa passam a usar só conversas de anúncio e de link. As diretas aparecem à parte: "+ N conversas diretas, sem anúncio".
- "Esperando resposta" e "Em atendimento" passam a usar a mesma base: a última mensagem é do contato, há mais de X minutos, respeitando o horário de atendimento.

**Passo 4: um só período**
- Seletor global: Hoje, 7, 30, 90 dias, Este mês, Mês anterior, Personalizado.
- O período vai na URL (`?de&ate`) e no cookie, e vale em todas as abas, Campanhas e Verba incluídas.
- O período em uso aparece de forma discreta em cada bloco.
- O Funil ganha o período como filtro. A opção "Todos" fica disponível para quem quer o kanban inteiro.

**Passo 5: a Meta fora do escopo**
- Meta não configurada vira "Não usado": some o "Conexão com problema" e o "Saldo não informado", e os cards da Meta saem das telas de resultado.
- A aba Instagram sai do menu enquanto a Meta não estiver conectada e aparece em Conexões como "disponível".

**Passo 6: bugs e detalhes (item 1.5)**
- Plural de "contato".
- "Atrasadas" limitado ao período, com a opção "Mais antigas".
- Controles soltos no Meu painel.
- Links: "Chegou ao WhatsApp" + coluna "Clique → venda", com o funil mostrando as duas leituras.
- O "1 Issue" do Next em dev.

**Passo 7: testes e documentos**
- Teste unitário para cada métrica, com casos de borda: zero, sem origem, período vazio, troca de período, venda a confirmar e contato fora das métricas.
- **Teste de aceite**: um conjunto fixo de dados em que Resumo, Meu painel, Relatório, Funil, Vendas, Links e Campanhas devolvem os mesmos números.
- `docs/metricas.md` com o glossário e `docs/ARCHITECTURE.md` atualizado.
- Verificação final: build, lint e testes, depois conferência tela a tela na demonstração e numa **cópia local** dos dados da Quezado (pergunta 4). Prints antes e depois.

Commits pequenos, um por passo.

---

## 4. Decisões que preciso de você (todas de uma vez)

1. **Branch e deploy:** produção publica da `deploy-gratuito`. Posso criar `fase-1-numeros` a partir dela e só fazer o merge quando você aprovar?
2. **Contato existente:** como definir quem "já existia antes"?
   - (a) A primeira mensagem do contato é anterior ao `connectedAt` do WhatsApp na plataforma. Só funciona se o histórico for importado.
   - (b) O contato está salvo na agenda do celular (o WhatsApp informa).
   - (c) As duas.
3. **Esperando resposta:** quantos minutos (X) contam como "esperando"? Hoje são 30. Vale só dentro do horário de atendimento?
4. **Cópia da Quezado:** posso fazer uma cópia **só de leitura** (export) dos dados da Quezado para o banco local, para conferir os números e confirmar a conta dos R$ 753? Nada é escrito na produção.
5. **"Cliente"** continua sendo "agendou ou fechou", ou passa a ser só "fechou"? Na Quezado, com a regra atual, consulta marcada já conta como cliente.
6. **Fase 4, 3D:** você reprovou o funil 3D hoje à tarde, e o documento pede um "funil vivo" com partículas. Mantenho isso na Fase 4 com outro desenho, ou removo?
