# Fase 5: IA dentro do painel (Gemini)

Plano para aprovação. Nada é feito antes do OK, e nada sobe sem "pode subir".

## 1. Como pagar (ou não pagar) a IA

Conferido em 02/12/2026 nas páginas do Google:

| Caminho | Custo | O que o Google faz com o que enviamos |
|---|---|---|
| **Chave grátis** (Google AI Studio, sem cobrança) | zero | Usa o conteúdo para melhorar os produtos dele, e **pessoas do Google podem ler** as perguntas e as respostas. Os limites diários mudam sem aviso; a Flash grátis já caiu de 250 para 20 pedidos por dia em 2025. |
| **Chave paga com os créditos do Google AI Pro** | US$ 10 por mês em créditos inclusos na assinatura, mais um depósito mínimo de US$ 5 na conta do Google Cloud (único) | Termos de processador de dados: não treina com o conteúdo, sem revisão humana. |
| Assinatura do ChatGPT ou do Claude | não serve | Assinatura de chat não dá chave de API para um servidor; os termos proíbem esse uso. |

Por isso o plano usa **duas pistas**, e cada recurso vai na pista certa:

- **Pista grátis**: só números agregados (conversas, vendas, investido, custo). Nenhum nome, telefone ou texto de conversa sai do painel.
- **Pista paga** (créditos do AI Pro): tudo o que lê texto de conversa. Os clientes da Quezado falam de processos com o escritório; mandar isso para revisão humana do Google é um problema de LGPD e de sigilo profissional. Sem a chave paga, esses recursos ficam nas regras de hoje, sem IA.

Conta de custo na pista paga (modelo Flash-Lite, preço atual de US$ 0,30 por milhão de tokens de entrada e US$ 2,50 de saída): uma leitura de conversa com uns 1.500 tokens de entrada e 100 de saída custa cerca de US$ 0,0007. Os US$ 10 do mês pagam umas 14 mil leituras. Lendo a conversa uma vez a cada pausa (e não a cada mensagem), dá folga larga para a Quezado e para mais clientes. O Google anunciou aumento de preço de alguns modelos em 01/01/2027; o modelo fica numa variável (`GEMINI_MODELO`) para trocar sem mexer no código.

## 2. O que já existe

- `apps/api/src/assistente/busca.service.ts` chama a Gemini por `fetch` quando há `GEMINI_API_KEY`. Hoje a chave não está no Render, então está desligado. Quando liga, manda **trechos de mensagens com nome do contato**: isso muda nesta fase.
- O classificador de conversas (`classification/`) e o de vendas (`sales/sale-classifier.ts`) funcionam por regra fixa, sem IA.
- `Lead.origemSugerida` existe desde a Fase 1, sem nada ligado.
- O "Gerar com IA" do Relatório só monta um prompt para colar no ChatGPT.
- A Auditoria já registra ações; a IA passa a registrar nela também.

## 3. Divisão em 5A e 5B

### 5A: a base e o que roda grátis

1. **Camada de provedor** em `apps/api/src/ia/` com `@google/genai`: um ponto único que escolhe a pista (grátis ou paga), aplica o limite do mês, mede tokens e trata falha (limite estourado ou chave ausente vira "IA indisponível agora", e a tela continua funcionando sem ela).
2. **Registro de uso**: tabela `ia_usos` (cliente, recurso, pista, modelo, tokens de entrada e saída, custo estimado, data). Migration com `down.sql`. Limite mensal por cliente em Ajustes, com padrão de US$ 2. Na visão do gestor, o gasto de cada cliente no mês.
3. **Chat do painel** no lugar do ⌘K: a IA chama funções sobre a camada única de métricas (`/metricas`) e responde só com o que elas devolvem. Sem dado, diz que não há. Pode responder com uma tabela curta. A busca de texto nas mensagens continua, mas os trechos aparecem para você na tela e **não vão para a IA**.
4. **Relatório**: botão "Escrever análise" que gera no próprio painel o texto no formato Observação → Interpretação → Impacto → Decisão, só com os números do período. O prompt para o ChatGPT continua disponível.
5. **Recomendações do Início**: o bloco "O que fazer" ganha a leitura da IA sobre os números, mantendo as regras atuais como reserva.

Tudo da 5A funciona com a chave grátis.

### 5B: leitura das conversas (só com a chave paga)

1. **Etapa do Kanban**: depois de 10 minutos sem mensagem nova, a IA lê a conversa e propõe a etapa (novo, em atendimento, qualificado, agendado, venda, perdido com motivo), seguindo as regras de Ajustes → Negócio. O card muda com o selo "movido pela IA · desfazer". A IA nunca marca venda confirmada.
2. **Venda "A confirmar"**: sinais como valor, "fechado", pedido de Pix, comprovante ou contrato criam a venda em "A confirmar" com o trecho da conversa como evidência. Confirmação em um clique.
3. **Origem sugerida**: lê a primeira mensagem das conversas sem rastro ("vi seu anúncio", "vim pelo Google") e preenche `origemSugerida` com o selo "sugerida pela IA". Não entra nos números até alguém aceitar.
4. Toda ação da IA vai para a Auditoria, com o "desfazer" registrado também.

O item 7 do pedido original (Conteúdo cruzando posts do Instagram) depende da Meta, que está fora do escopo. Fica para depois.

## 4. Regras que valem para a fase

- A IA sugere e o humano confirma tudo que mexe em dinheiro, venda confirmada ou campanha.
- Chaves só no `.env` e no Render, coladas por você: `GEMINI_API_KEY` (grátis), `GEMINI_API_KEY_PAGA` (créditos do AI Pro), `GEMINI_MODELO`. O `.env.example` ganha as três no começo da fase.
- Sem chave, nada quebra: cada tela volta ao comportamento de hoje.
- Testes com a IA simulada (nenhum teste chama o Google), mais um roteiro de conferência com a chave real no local.

## 5. Decisões que preciso de você

1. Qual plano você já paga: Google AI Pro, ChatGPT ou Claude? Se for o AI Pro, a 5B usa os créditos dele; se for outro, a 5B precisa de um cartão no Google Cloud (custo estimado de poucos dólares por mês) ou fica de fora.
2. Concorda que a leitura de conversas (5B) só liga com a chave paga, nunca com a grátis?
3. O limite padrão de US$ 2 por cliente no mês está bom?
4. No Kanban, a IA move o card sozinha com "desfazer" (como no pedido original) ou só sugere e você aceita?

## 6. Respostas dele (02/12/2026)

1. Paga o **Google AI Pro**: a pista paga usa os US$ 10 de créditos do mês (depósito único de US$ 5 no Google Cloud, feito por ele).
2. **A leitura de conversas pode usar a chave grátis.** Ficou registrado que, na grátis, o Google pode usar e revisar o texto. Como a chave paga existe, a regra fica: com `GEMINI_API_KEY_PAGA` colada, toda leitura de conversa vai por ela; sem ela, vai pela grátis. A 5B deixa de depender da chave paga.
3. Limite padrão de **US$ 2 por cliente** no mês.
4. No Kanban, a IA **move o card com "desfazer"**.

## 7. Atualização: custo zero (02/12/2026)

Ele não quer gastar nada, nem o depósito de US$ 5. Muda assim:

- **Só a chave grátis** (`GEMINI_API_KEY`). Sai a `GEMINI_API_KEY_PAGA`. A chave deve ser criada num projeto do Google **sem conta de cobrança ligada**: assim o Google recusa o pedido quando a cota acaba, e nunca cobra.
- **O limite deixa de ser em dólar e passa a ser em pedidos por dia.** A cota grátis é do projeto inteiro e pequena (muda sem aviso; confira em aistudio.google.com/rate-limit). A camada de provedor guarda uma reserva por recurso e divide o resto entre os clientes, para um cliente não gastar a cota dos outros. A tabela `ia_usos` registra pedidos e tokens, sem custo.
- **Modelo Flash-Lite por padrão**, que tem a cota grátis maior. Fica em `GEMINI_MODELO` para trocar.
- **Ordem de prioridade quando a cota aperta:** 1) chat que alguém está usando; 2) venda "A confirmar"; 3) etapa do Kanban; 4) origem sugerida; 5) análise do relatório e recomendações do Início, que ficam guardadas por um dia em vez de geradas a cada visita.
- **Economia na leitura de conversas:** uma leitura por conversa depois de 10 minutos de pausa, só com as mensagens novas desde a última leitura, e várias conversas no mesmo pedido quando possível.
- **Quando a cota acaba**, cada tela volta às regras de hoje e mostra "IA pausada até amanhã" em Ajustes. Nada quebra.
- A 5B continua como planejada, na chave grátis.

## 8. O que a 5A entregou (02/12/2026, local)

- **API `apps/api/src/ia/`**: `modelo.ts` (Gemini por `@google/genai`, troca de provedor sem mexer nos recursos), `cota.ts` (cota por dia do Google, com teto por recurso: chat 100%, venda 90%, Kanban 80%, origem 70%, relatório e Início 60%; limite por cliente), `ia.service.ts` (ponto único: ligada, cota, chamada, registro em `ia_usos`; depois de um 429 diário para até a meia-noite do Pacífico), `chat.service.ts` (function calling com `metricas_do_periodo`, `investimento_por_campanha` e `links_rastreaveis`; nenhuma devolve nome, telefone ou texto de conversa), `analises.service.ts` (análise do relatório e leitura do Início, guardadas em `ia_respostas_guardadas`).
- **Rotas**: `POST /ia/chat`, `POST /ia/analise-do-relatorio`, `GET /ia/leitura-do-inicio`, `GET /ia/situacao`, `PATCH /ia/ajustes` (com auditoria). A barra ⌘K (`POST /busca`) passou a responder pelo chat; os trechos de mensagens continuam só na tela.
- **Migration** `20261203200000_ia_gratis` com `down.sql` (testada subir, desfazer, subir no banco local).
- **Telas**: barra de perguntas com histórico e "Números consultados"; relatório com "Escrever análise" (Observação → Interpretação → Impacto → Decisão) na aba "Gerar com IA"; "O que fazer" do Início com a leitura da IA completando as regras (selo "IA"); Ajustes → Operação com o cartão "Inteligência artificial" (liga e pedidos por dia).
- **Variáveis**: `GEMINI_API_KEY`, `GEMINI_MODELO` (padrão `gemini-flash-lite-latest`), `IA_PEDIDOS_POR_DIA` (200), `IA_LIMITE_POR_CLIENTE` (60), no `.env.example` e no `render.yaml`.
- **Verificação**: API 1191 testes, web 257, lint sem aviso novo, build das duas. Na tela, com a API nova na porta 3011 e sem chave: Início, ⌘K, relatório e Ajustes funcionam e explicam que a IA não está ligada. A chamada real ao Gemini só foi testada com o modelo simulado; falta conferir com a chave dele.
