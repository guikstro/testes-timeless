# Métricas do painel

Cada número do painel tem **uma definição só**, calculada em
`apps/api/src/metricas/calculo.ts` e servida por `GET /api/metricas?de&ate`.
As telas leem dali (o `/analytics/overview` devolve o mesmo pacote em
`metricas`). Uma métrica nova entra primeiro na camada única, com teste.

O teste de aceite `apps/api/test/mesmos-numeros.e2e-spec.ts` monta um conjunto
fixo de dados e confere que Resumo, Meu painel, Relatório, Funil, Vendas,
Links e Campanhas mostram os mesmos números para o mesmo período.

## Período

- Dois dias civis de Brasília, `de` e `ate`, inclusivos (`AAAA-MM-DD`).
- Opções: Hoje, 7, 30 e 90 dias, Este mês, Mês anterior, Personalizado.
- O período fica no endereço (`?periodo=` ou `?de&ate`) e no cookie
  `timeless_periodo`, e vale para todas as abas.
- O quadro do Funil também tem **Todos**, sem período.
- Gasto de anúncio é gravado por dia (meia-noite UTC do dia civil). A janela
  do gasto usa o mesmo formato (`diasDoGasto`) para não perder um dia na ponta.

## Contato e origem

| Termo | Definição |
|---|---|
| **Conversa** | Contato novo: `firstContactAt` no período, sem os que estão fora das métricas. |
| **Fora das métricas** | Contato marcado como "Não é lead", contato antigo (`contato_existente`) ou arquivado. Não entra em conversa, cliente, venda nem custo. A marcação é **manual**, com desfazer e registro na Auditoria. |
| **Conversa de anúncio** | Origem `ANUNCIO`: anúncio da Meta (clique para o WhatsApp) ou clique no link com marca de anúncio (gclid, fbclid, UTM de anúncio). |
| **Conversa de link** | Origem `LINK_RASTREAVEL`: link nosso sem marca de anúncio (bio, e-mail, QR). |
| **Conversa rastreada** | Anúncio + link. É o número principal. |
| **Conversa direta** | Escreveu direto, sem origem comprovada. Aparece à parte, nunca some. |

## Funil

| Termo | Definição |
|---|---|
| **Cliente** | Conversa do período que **agendou ou fechou** (`meetingScheduledAt` preenchido ou venda confirmada). |
| **Etapas do Funil** | Coorte: quem chegou no período e até onde foi. Chegaram → Contatados → Qualificados → Reunião ou além (= clientes) → Fecharam. |
| **Fecharam** | Contatos da coorte com venda confirmada. Pode diferir de "vendas confirmadas": uma venda de outubro de quem chegou em setembro conta em vendas de outubro, mas no funil de setembro. |
| **Quadro (kanban)** | Mostra as conversas do período por status. Descartados ficam fora das colunas: colunas + descartados = conversas. |

## Vendas e dinheiro

Todo valor monetário é inteiro em centavos.

| Termo | Definição |
|---|---|
| **Data da venda** | `occurredAt`; sem ela, `confirmedAt`; sem as duas, `createdAt`. |
| **Venda confirmada** | Status `CONFIRMED` com a data da venda no período. |
| **Receita** | Soma das vendas confirmadas do período. |
| **Venda a confirmar** | Status `POSSIBLE` (com dúvida) ou `PROBABLE` (a confirmar), com a **data da venda** no período, igual à aba Vendas. |
| **Investido** | Gasto diário das campanhas no período, Meta + Google ou só a plataforma pedida. |
| **Custo por conversa** | Investido ÷ conversas de anúncio. Vazio (não zero) sem conversa ou sem gasto. |
| **Custo por cliente** | Investido ÷ clientes de anúncio. Vazio sem cliente ou sem gasto. |

## Links

| Termo | Definição |
|---|---|
| **Clique no link** | Clique real no link rastreável: sem robôs, prévias e repetidos. |
| **Chegou ao WhatsApp** | Conversas do período que vieram de um clique no link. Substitui o antigo "Conversão 100%". |
| **Clique → venda** | Vendas do link ÷ cliques. |
| **Percentuais do funil do link** | Cada barra mostra as duas leituras: "% da etapa anterior" e "% dos cliques". |

## Clique no anúncio × clique no link

São métricas diferentes. **Cliques no anúncio** é o que a plataforma contou
(Google e Meta), e o clique vai para a página. **Clique no link** é o nosso
link rastreável. As telas nunca somam os dois.

## Meta "em uso"

A Meta conta como em uso só com `MetaConnection.status = CONNECTED`
(`metaEmUso` na sessão). Sem isso:

- Conexões mostra "Não usado";
- o Instagram sai do menu e aparece em Conexões como "Disponível";
- o saldo das contas mostra "Sem conexão ativa";
- gasto já registrado continua contando no investido do período.

## Esperando resposta

- **Atrasadas**: conversas em que a última mensagem é do contato, dentro do período.
- **Mais antigas**: as mesmas, de antes do período.
- Atrasadas + mais antigas = o total sem período.

## Casos conhecidos (a tratar nas próximas fases)

- `/sales/analytics` (aba Vendas) filtra só por `occurredAt` e não tira contatos
  fora das métricas. No conjunto de teste bate com a camada única, mas pode
  divergir com vendas sem `occurredAt`.
- Na tabela de campanhas, `qualificados` não conta quem pulou direto para
  reunião agendada.
- Os blocos do Personalizar (antigo Meu painel) leem `/analytics/overview`, e o
  bloco "Clientes" ainda segue a regra antiga: em novembro, nos dados de
  demonstração, mostrou 1, e o Resumo mostrou 28. Precisa passar a ler a camada
  única.
