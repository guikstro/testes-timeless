

# Prompt para o Claude Code — Reestruturação do Painel Timeless

> Cole tudo abaixo no Claude Code, dentro da pasta do repositório.

---

## Contexto

Você vai trabalhar no **Painel Timeless** (Next.js, deploy na Vercel em `tracking-timeless.vercel.app`). É um sistema de atribuição **anúncio → WhatsApp → venda**: links rastreáveis, leitura do WhatsApp, funil de atendimento, vendas, campanhas, verba e relatórios por cliente. Hoje eu (Guilherme, gestor de tráfego) uso para gerir meus clientes. O plano é vender como produto depois do MVP. O primeiro cliente real é a **Quezado & Brasil Advogados**.

Fiz uma auditoria completa do painel em demonstração (localhost) e em produção com dados reais. Este documento traz tudo o que foi decidido, em fases. **Siga a ordem das fases.** Não pule para o visual antes de corrigir os números.

### Regras de trabalho (obrigatórias)

1. **Antes de codar, leia o repositório** e me devolva um mapa curto: onde cada métrica é calculada, onde ficam as rotas/abas, como o período é aplicado em cada tela e qual é o modelo de dados de lead/conversa/venda/campanha.
2. **Faça um plano por fase** e espere meu "ok" antes de executar cada fase.
3. **Banco:** trabalhe no banco de teste/local. Nunca rode migration, seed ou script destrutivo contra produção sem me pedir antes. Toda migration precisa ser reversível.
4. **Credenciais:** nada de chave em código. Tudo em `.env`, com o `.env.example` atualizado.
5. **Uma branch por fase**, com commits pequenos e mensagens claras.
6. **Testes:** toda métrica nova ou alterada ganha teste unitário com casos de borda (zero, sem origem, período vazio, troca de período).
7. **Verificação:** ao fim de cada fase, rode build, lint e testes. Abra o painel e confira tela por tela, com os dados de demonstração e com uma cópia dos dados da Quezado, se houver. Me mostre o antes e depois.
8. **Fora do escopo agora:** a **integração com a Meta** (não conectar, não depurar). Ver a Fase 1.4.
9. Textos da interface em **português do Brasil**, tom profissional, sem cara de "site feito por IA" (ver a Fase 3).

---

## FASE 1 — Números confiáveis (prioridade máxima)

Problema: o mesmo conceito aparece com valores diferentes em telas diferentes. Exemplos encontrados:

**Na demo (30 dias):**
- Clientes: 29 no Resumo, 8 ou 26 no Meu painel.
- Vendas: 21 na aba Vendas, 40 na coluna do Funil, 5 nos Links.
- Atendimento: "26 em conversa" com "74 esperando resposta", e a coluna "Em atendimento = 0".
- Campanhas: "0 conversas" ao lado de "a Meta registrou 8".

**Em produção (Quezado):**
- Investimento: R$ 753,25 no Relatório, R$ 338 na Presença local (Google), R$ 88 em Campanhas e na Verba.
- Cliques: "248 cliques nos anúncios" no Resumo, 5 cliques reais nos Links, 12 e 9 por campanha.
- R$ 84 por conversa, mas só 1 de 9 conversas tem campanha identificada.

### 1.1 Camada única de métricas
- Crie um módulo único (ex.: `lib/metrics/`) com **uma função por métrica**. Todas as telas (Resumo, Meu painel, Relatório, Funil, Vendas, Links, Campanhas, Verba, Presença local e IA) leem dali. Nenhuma tela calcula número por conta própria.
- Escreva um glossário no código e em `docs/metricas.md`:

| Métrica | Definição |
|---|---|
| **Clique no anúncio** | clique contado pela plataforma de anúncio (Google). |
| **Chegou ao WhatsApp** | clique em link rastreável que virou mensagem, descontando robôs/prévias e cliques repetidos em menos de 30 min (a regra atual dos Links). |
| **Conversa** | contato que mandou mensagem no período. |
| **Conversa de anúncio** | conversa com origem atribuída a campanha ou link rastreável. |
| **Conversa orgânica/direta** | ver 1.2. |
| **Cliente** | contato com agendamento ou venda confirmada (definição configurável por negócio: contrato, paciente, pedido). |
| **Venda** | somente venda **confirmada**. "A confirmar" e "com dúvida" ficam fora dos totais e aparecem separadas. |
| **Investido** | gasto informado pelas APIs ou registros, no período selecionado. |
| **Custo por conversa** | investido ÷ **conversas de anúncio** (nunca ÷ todas as conversas). |
| **Custo por cliente** | investido ÷ clientes vindos de anúncio. |

- A coluna do Funil "Vendas" e a aba Vendas devem bater sempre.
- "Em atendimento" e "esperando resposta" usam a mesma base. Defina: *esperando* = última mensagem é do contato e está sem resposta há mais de X minutos, respeitando o horário de atendimento se a opção estiver ligada.

### 1.2 Conversas que NÃO vieram da Timeless (bug relatado)
Hoje, qualquer pessoa que manda mensagem para o número conta como "conversa iniciada", mesmo sem ter passado por anúncio ou link.
- Crie o campo de origem do contato com estes valores: `anuncio` (campanha identificada), `link_rastreavel`, `organico_direto` (mandou mensagem sem rastro) e `desconhecido`.
- O **número principal do Resumo** e o **custo por conversa** usam só conversas de anúncio e de link rastreável.
- Conversas orgânicas aparecem **separadas**: "+ 8 conversas diretas, sem anúncio" (link para a lista).
- Contatos já existentes (cliente antigo, fornecedor, família, spam) não podem inflar a métrica. Faça assim:
  - um botão **"Não é lead"** / "Arquivar" no card e na conversa, que tira o contato de todas as métricas;
  - uma regra: contato que já existia antes da data de entrada do cliente na plataforma é marcado como `contato_existente`, fora das métricas por padrão.
- Deixe preparado (sem ligar ainda) um ponto onde a IA da Fase 5 lê a primeira mensagem ("vi seu anúncio", "vim pelo Google") e sugere a origem com um selo "origem sugerida pela IA".

### 1.3 Um só período para o painel inteiro
- Hoje Campanhas e Verba usam o **mês do calendário**, e o resto usa "últimos 30 dias". Unifique: um seletor global de período (Hoje, 7, 30, 90 dias, Este mês, Mês anterior, Personalizado) que fica no topo e **persiste entre as abas** (URL + estado).
- Todo número mostra o período em uso de forma discreta.
- Investigue e me explique de onde vem a diferença entre R$ 753,25 (Relatório) e R$ 338 (Google na Presença local). Pode ser gasto antigo da Meta somado indevidamente. Corrija na camada única.

### 1.4 Meta fora do escopo agora
- Não conectar nem depurar a Meta.
- Quando a Meta não está configurada, **não** mostre "Conexão com problema" nem "Saldo não informado". Mostre o canal como "Não usado" e esconda os cards de Meta nas telas de resultado.
- A aba **Instagram** some do menu enquanto a Meta não estiver conectada (vai para Conexões como "disponível").
- O gasto antigo da Meta não entra no "Investido" do período se a conexão está inativa, a menos que exista dado no próprio período.

### 1.5 Bugs e detalhes
- "9 contato a mais" → tratar plural ("9 contatos a mais").
- O filtro "Atrasadas" mostra conversas de meses atrás. Limite ao período ou crie a opção "Mais antigas" separada.
- Os cards do Meu painel mostram texto solto ("← → 1/3 2/3 3/3 ✕") no texto da página. Corrija a acessibilidade e os controles ocultos.
- A coluna "Conversão 100%" nos Links mede clique → conversa. Renomeie para "Chegou ao WhatsApp" e adicione a coluna "Clique → venda".
- No funil horizontal dos Links, as porcentagens (ex.: "Vendas 56%") são relativas à etapa anterior. Mostre as duas leituras ou deixe explícito ("56% dos agendamentos").
- Corrija o erro que aparece no indicador "1 Issue" do Next em dev.

**Critério de aceite da Fase 1:** um teste que, com um conjunto fixo de dados, garanta que Resumo, Meu painel, Relatório, Funil, Vendas, Links e Campanhas mostram **os mesmos números** para o mesmo período.

---

## FASE 2 — Navegação: de 13 abas para 5 áreas

Hoje são 4 menus, 13 abas e sub-abas dentro de abas, com telas duplicadas (Resumo × Meu painel) e informação espalhada (faturamento escondido em Contatos → Vendas; Verba separada de Campanhas).

Nova estrutura:

1. **Início**: uma tela só (Resumo e Meu painel fundidos). Layout padrão pronto e o botão "Personalizar" para editar blocos (arrastar, remover, salvar). Presença local e Relatório viram blocos/atalhos aqui.
2. **Vendas**: o Funil (kanban) com a conversa abrindo num painel lateral ao clicar no card (estilo Intercom/Attio). Conversas e Vendas viram **visões/filtros** da mesma área (Kanban | Lista | Conversas | Vendas confirmadas | A confirmar).
3. **Anúncios**: Campanhas + Verba em uma tela (investimento, saldo/dias restantes e resultado por campanha). Links rastreáveis como sub-seção "Links".
4. **Conteúdo**: Instagram (escondido até conectar a Meta) e, depois, sugestões de conteúdo pela IA.
5. **Ajustes**: Conexões (loja de integrações), Marca (Fase 4), Negócio (o que conta como venda/cliente), Equipe, Notificações, Segurança, Auditoria.

Além disso:
- **Relatório** continua existindo (é forte), acessível pelo Início e por um botão "Gerar relatório".
- O modo **"Dentro do cliente / Encerrar visita"** fica como está: é ótimo para o gestor. Adicione um **seletor de clientes** no topo para o gestor trocar de conta sem sair.
- Crie a visão do **gestor (multi-cliente)**: uma lista de todas as contas com status (conexões ok?, gente esperando, custo por conversa, variação da semana).
- Redirecione as rotas antigas para as novas (não quebre links salvos).

---

## FASE 3 — Textos (UX writing)

Princípios:
- Título afirmativo, sem subtítulo explicando a tela. Explicações vão para um ícone ⓘ ou tooltip.
- Todo número vem com comparação curta: "−19% vs. período anterior".
- Na interface do cliente: "contato" em vez de "lead". "Origem" em vez de "atribuição/UTM". "Caminho até virar cliente" em vez de "funil", quando for texto para o dono.
- Vocabulário por tipo de negócio (contrato / paciente / pedido), vindo de Ajustes → Negócio.
- Sem exclamação, sem emoji, sem frases genéricas.

Exemplos obrigatórios:

| Hoje | Novo |
|---|---|
| "Consideramos cliente quem já tem agendamentos ou comprou." | ⓘ no rótulo "Clientes" |
| "↘ 7 a menos que no período anterior" | "−19% vs. período anterior" |
| "Monte a sua visão do negócio: arraste para o painel os indicadores…" | botão "Personalizar" |
| "Um endereço exclusivo para cada canal. Quando alguém clica e envia…" | "Links com origem rastreada" |
| "Escolha uma conversa à esquerda para ler e responder." | abrir já a conversa mais urgente |
| "Ainda coletando dados" | "Poucos dados (8 conversas). Avalie em 5 dias." |
| "Pergunte sobre seus leads…" | "Pergunte, ex.: qual campanha trouxe mais contratos?" |
| "Retorno 0,00x" / "Ticket médio: Sem base" no Relatório | esconder o bloco até existir a 1ª venda |

Entregável: varra **todas** as strings da interface, centralize num arquivo de textos (ex.: `lib/copy/pt-BR.ts`) e me mande uma tabela antes/depois para eu aprovar antes de aplicar.

---

## FASE 4 — Design premium e personalização

### 4.1 Direção visual
Hoje o painel é escuro e verde com cara de template shadcn. A nova direção é **premium, minimalista, editorial**, coerente com "Timeless. Built to last.":
- muito respiro, tipografia forte, poucos elementos, número grande com protagonismo;
- referências: **Linear** (densidade, velocidade, atalhos), **Mercury** (dinheiro com elegância), **Stripe Dashboard** (gráficos com comparação de período), **Attio** (kanban/CRM), **Vercel/Raycast** (acabamento);
- microinterações (Framer Motion): números contando ao carregar, o card de "esperando resposta" com pulso sutil, transições de 150–200 ms, confirmação animada quando uma venda é detectada, skeletons em vez de spinners;
- **3D com moderação** (React Three Fiber ou Spline), só em 1 ou 2 lugares e com fallback leve:
  1. "Funil vivo" no Início: partículas descendo de anúncio → conversa → cliente, proporcionais aos números reais;
  2. mapa das cidades de origem dos cliques (o dado já existe).
- Respeitar `prefers-reduced-motion`. Lighthouse de performance ≥ 85 no Início.
- Responsivo (o dono vai abrir no celular). Modo claro e escuro.

### 4.2 Início: o que o dono vê de cara (nesta ordem)
1. **Saúde das conexões** (só quando há problema): "Google Ads sem atualizar há 2 dias → Verificar".
2. **Dinheiro:** investido, clientes vindos de anúncio, custo por cliente, receita e retorno.
3. **Urgência:** "7 pessoas esperando resposta", com botão que abre direto a conversa.
4. **O que fazer:** 2 ou 3 recomendações (a IA preenche na Fase 5; até lá, regras simples, ex.: "campanha X gastou R$ 150 sem conversa").
5. **Verba:** saldo e dias restantes.
6. Gráfico do período com comparação.

### 4.3 Personalização por cliente (Ajustes → Marca)
- Upload de **logo** e **foto de perfil** (do usuário e de cada membro da equipe), com corte circular e compressão.
- **Cor de destaque**: 6 a 8 presets com contraste validado (WCAG AA) e a opção de cor livre com validação automática.
- **Estilo**: "Editorial" (P&B, serifa nos títulos), "Tech" (atual refinado) e "Quente" (tons terrosos). Implementar com design tokens/CSS variables.
- Modo claro / escuro / automático, salvo por usuário.
- Tela de login e o PDF do Relatório usam a marca do cliente (base para white-label no futuro).

---

## FASE 5 — IA dentro da plataforma (Gemini)

- Provedor: **Gemini API** (Google AI Studio), via `@google/genai`. A chave fica em `GEMINI_API_KEY` no `.env`, nunca no cliente/browser. Todas as chamadas passam por rota de servidor. Crie uma camada de provedor (`lib/ai/provider.ts`) para trocar de modelo depois sem reescrever.
- Registre custo e tokens por cliente e por recurso, com um limite mensal configurável.

Recursos, em ordem:
1. **Chat do painel** (substitui o ⌘K): responde perguntas sobre os dados do cliente usando **function calling** sobre a camada única de métricas (Fase 1). Nunca inventa número: se não houver dado, diz que não há. Pode responder com mini-gráfico/tabela.
2. **Leitura de conversas → kanban automático**: a cada mensagem nova, classifica a etapa (novo, em atendimento, qualificado, agendado, venda, perdido + motivo) e move o card com o selo "movido pela IA · desfazer". As regras de cada etapa vêm de Ajustes → Negócio (ex.: Quezado: "venda = contrato assinado/honorário combinado").
3. **Detecção de venda**: identifica sinais (valor, "fechado", pedido de Pix, comprovante, contrato) e cria a venda em **"A confirmar"**, com o trecho da conversa como evidência. Confirmação em 1 clique. Nada some sem registro.
4. **Origem sugerida**: lê a primeira mensagem e sugere a origem para conversas sem rastro (ver 1.2).
5. **Relatório**: o "Gerar com IA" atual passa a seguir o formato **Observação → Interpretação → Impacto → Decisão**, sem inventar resultados.
6. **Recomendações do Início** (ver 4.2).
7. (Depois de conectar a Meta) **Conteúdo**: cruza posts do Instagram com conversas geradas e sugere pautas e roteiros.

Regras de segurança da IA: ela **sugere**, o humano **confirma** tudo que mexe em dinheiro, venda confirmada ou campanha. Log de toda ação da IA em Auditoria.

---

## FASE 6 — Conexões e controle de campanha

- **Ajustes → Conexões**: grade de cards (logo, status, última sincronização, botão conectar/desconectar), com indicador de saúde que alimenta o Início.
  - Agora: WhatsApp, Google Ads.
  - Preparadas como "em breve": Meta Ads/Instagram, TikTok Ads, Google Meu Negócio, Google Calendar/Calendly (agendamento entra no funil), Asaas/Mercado Pago/Stripe (pagamento confirma venda), RD Station/HubSpot, Google Sheets, Webhook/n8n.
- **Pausar e ativar campanha do Google Ads** pelo painel (Google Ads API, status `PAUSED`/`ENABLED`): botão com modal de confirmação mostrando o nome da campanha e o gasto do dia. Permissão só para os papéis gestor/admin. Log em Auditoria (quem, quando, de qual status para qual). Deixe a interface pronta para a Meta reutilizar.
- **Verba do Google em conta pré-paga** (Pix/boleto): o Google não informa saldo, então mantenha o registro de recarga, simplificado para 1 campo. Calcule automaticamente dias restantes = saldo ÷ gasto médio diário dos últimos 7 dias. Avise no Início quando restarem menos de 5 dias.
- **Alerta de espera fora do painel**: quando alguém espera mais de X minutos, notificar o responsável (push do navegador e, opcional, mensagem no WhatsApp do atendente). Configurável em Ajustes → Notificações.

---

## Entregas que espero de você

1. Mapa do repositório + plano da Fase 1 (antes de codar).
2. Ao fim de cada fase: resumo do que mudou, prints antes/depois, testes passando e pendências.
3. `docs/metricas.md` (glossário) e `docs/arquitetura.md` atualizados.
4. Lista de decisões que precisam de mim, em perguntas objetivas, de uma vez só, sem parar o trabalho a cada dúvida pequena.

Comece agora pelo **mapa do repositório e o plano da Fase 1**.
