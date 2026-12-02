# Fase 3: textos (UX writing)

Branch `fase-3-textos`, criada a partir de `fase-2-navegacao` (`88d124e`).
Nenhum texto foi alterado ainda. Este documento é a tabela antes/depois para aprovação.

## 1. O que foi varrido

- 1.772 textos visíveis em 170 arquivos `.tsx` de `apps/web/src`, mais as frases montadas em `lib/` (por exemplo, `lib/campanhas/resultado.ts`).
- Ficam fora as telas que só a equipe vê: Clientes, Saúde, Início da equipe, Equipe, Relatório geral e Design. Nelas, "lead" continua sendo o termo de trabalho.
- O que a varredura encontrou:

  | Achado | Quantidade |
  |---|---|
  | "lead" em telas do cliente | 94 textos |
  | "funil" em telas do cliente | 7 |
  | "atribuição" ou "UTM" | 0 (nada a trocar) |
  | Símbolos (✓, ↗, ↘) | 2 lugares |
  | Telas com subtítulo explicativo sob o título | 14 |

## 2. Como os textos ficam organizados

- **Arquivo novo `apps/web/src/lib/copy/pt-BR.ts`.** Guarda os textos fixos, agrupados por tela (`inicio`, `vendas`, `anuncios`, `conteudo`, `ajustes`, `comum`). As telas importam daqui em vez de escrever o texto no JSX.
- **Termos que dependem do tipo de negócio** (contato, agendamento, venda, contrato) continuam vindo de `lib/vocabulario.ts`, que já existe e já tem `contatos`. O arquivo de textos usa funções, por exemplo `semContatos(v) => \`Nenhum ${v.contato} no período\``. Assim não surge um segundo lugar para a mesma palavra.
- **Comparações** ("−19% vs. período anterior") passam a sair de uma única função, `variacao()` em `lib/copy/numeros.ts`, com testes.
  - Regra: percentual quando o período anterior tem base; quando o anterior é zero, "Primeiro período com dados", e não "+∞%".
- **Explicações saem do subtítulo e vão para um ⓘ ao lado do rótulo.** Para isso entra um componente `Info` (tooltip acessível por teclado, sem biblioteca nova).
- **Ordem de aplicação, tela a tela:** Início → Vendas → Anúncios → Conteúdo → Ajustes → páginas públicas. Cada tela passa a ler do arquivo de textos, com os testes rodando a cada etapa.

## 3. Tabela antes/depois

### 3.0 Hero do Início (pedido de 02/12: "é muita informação")

**Onde isso mora nas fases**
- O desenho completo do Início é da Fase 4.2: saúde → dinheiro → urgência → o que fazer → verba → gráfico.
- O excesso da hero, porém, é quase todo texto. Por isso o corte entra agora, na Fase 3, sem mudar o visual. A Fase 4 parte da hero já enxuta.

**Hoje, de cima para baixo, são 8 informações antes da dobra:**
1. o número 28;
2. "novos clientes em novembro";
3. "Consideramos cliente quem já tem agendamentos ou comprou.";
4. "↘ 5 a menos que no período anterior";
5. a linha de 4 números: cliques nos anúncios, em conversa, por conversa de anúncio e clientes. "Clientes" repete o 28;
6. a faixa "18 pessoas esperando resposta";
7. "Ver mais";
8. a frase do botão "Abrir relatório completo".

**Novo: a hero responde uma pergunta só, "quantos clientes vieram", em 3 linhas**

| Linha | Hoje | Novo |
|---|---|---|
| Número | 28 | 28 (igual) |
| Rótulo | novos clientes em novembro | novos clientes em novembro ⓘ |
| Explicação | Consideramos cliente quem… | sai (vai para o ⓘ) |
| Comparação | ↘ 5 a menos que no período anterior | −15% vs. outubro |

**O que acontece com o resto**
- **Linha de 4 números:** "clientes" sai, porque já é a hero. "Cliques nos anúncios" sai do Início e fica em Anúncios. Ficam 2 números, "investido" e "custo por conversa", com a mesma tipografia pequena de hoje. É o começo do bloco "Dinheiro" da Fase 4.2.
- **"Esperando resposta":** fica. É a urgência da 4.2, e o botão vai abrir direto a conversa mais antiga (exemplo 5).
- **"Ver mais":** fica.
- **"Funil detalhado, horários…":** sai. O link "Abrir relatório completo" basta.
- **Sem cliente no período:** a hero mostra as conversas vindas de anúncio, como hoje, também com 3 linhas. A linha "+ N conversas diretas" vai para o ⓘ.

### 3.1 Os exemplos obrigatórios do brief

| # | Onde | Hoje | Novo |
|---|---|---|---|
| 1 | `dashboard/resumo-simples.tsx:69` | "Consideramos cliente quem já tem agendamentos ou comprou." | A frase sai. Rótulo "novos clientes" com ⓘ: "Cliente é quem já tem agendamento ou comprou." O texto do ⓘ usa o vocabulário do negócio. |
| 2 | `dashboard/resumo-simples.tsx:141` (`Variacao`) | "↘ 7 a menos que no período anterior" | "−19% vs. período anterior" (sem seta; a cor continua indicando subida ou queda). Com 1 dia: "−19% vs. ontem". |
| 3 | `dashboard/page.tsx` (Personalizar) | "Monte a sua visão do negócio: arraste para o painel os indicadores…" | Só o botão "Personalizar". Na tela de edição, título "Personalizar o Início", sem parágrafo. |
| 4 | `anuncios/links/page.tsx:80` | Título "Links rastreáveis" + "Um endereço exclusivo para cada canal. Quando alguém clica e envia…" | Título "Links com origem rastreada". A explicação vai para um ⓘ no título. |
| 5 | `vendas/conversas/inbox-chat.tsx:63` | "Escolha uma conversa à esquerda para ler e responder." | Abre direto a conversa mais urgente: a mais antiga esperando resposta; se nenhuma espera, a mais recente. Sem conversas: "Nenhuma conversa no período." |
| 6 | `lib/campanhas/resultado.ts:114` | "Ainda coletando dados" | "Poucos dados (8 conversas). Avalie em 5 dias." Os dias saem da diferença até a amostra mínima que `poucaAmostra()` já usa. Sem previsão possível: "Poucos dados (8 conversas)." |
| 7 | `components/assistente/barra-de-perguntas.tsx:120` | "Pergunte sobre seus leads…" | "Pergunte, ex.: qual campanha trouxe mais contratos?" ("contratos" vem do vocabulário: "pedidos", "pacientes", conforme o negócio). |
| 8 | `relatorio/relatorio-impresso.tsx:114-136` | "Retorno 0,00x" / "Ticket médio: Sem base" | Os blocos Ticket médio e Retorno somem até existir a 1ª venda com valor. Custo por cliente some até existir o 1º cliente. |

### 3.2 Títulos de tela: afirmativos, sem subtítulo explicativo

O que hoje é subtítulo vira ⓘ no título quando explica algo útil, ou sai quando só repete o título.

| Tela | Hoje (título / subtítulo) | Novo título | Subtítulo |
|---|---|---|---|
| Vendas (Kanban) | "Funil de atendimento" / "Cada pessoa que chamou no WhatsApp, da primeira mensagem ao fechamento…" | "Caminho até virar cliente" | vai para ⓘ |
| Vendas confirmadas / A confirmar | "Vendas" / "As vendas registradas pela equipe e as identificadas automaticamente…" | "Vendas confirmadas" e "Vendas a confirmar" (um por aba) | sai |
| Lista | "Lista de contatos" | "Contatos" | — |
| Anúncios | "Anúncios" / "Quanto cada campanha investiu, quanto sobra e o que trouxe de volta." | "Anúncios" | sai |
| Verba | "Verba do mês" / frase-resumo calculada | "Verba do mês" | fica: é um número, não uma explicação |
| Instagram | "Instagram" / "Veja o desempenho de cada post e Reels…" | "Instagram" | vai para ⓘ |
| Conexões | "Conexões" / "As fontes que alimentam o seu painel…" | "Conexões" | sai |
| Google Ads | "Google Ads" / "Quanto cada campanha gasta e o que ela traz…" | "Google Ads" | vai para ⓘ |
| Fontes de vendas | "Fontes de vendas" / "Conecte seu CRM, ERP, pagamentos…" | "Fontes de vendas" | vai para ⓘ |
| Ajustes | "Ajustes" / "Sua conta e a equipe Timeless…" | "Ajustes" | sai |
| Notificações | "Notificações" / "Tudo o que pediu a sua atenção enquanto você estava em outra tela…" | "Notificações" | sai |
| Relatório (equipe) | "Relatório para o cliente" / "Um retrato completo do período, com números reais…" | "Relatório do período" | sai |
| Erro de tela | "Não foi possível carregar esta tela" / "O problema já foi registrado do nosso lado…" | igual | fica: orienta o que fazer |

### 3.3 "lead" → "contato" nas telas do cliente (94 textos)

A troca é mecânica e segue a mesma regra em todos os casos. Abaixo, uma amostra; a lista completa, com arquivo e linha, sai no commit.

| Hoje | Novo |
|---|---|
| Leads | Contatos |
| Novos leads | Novos contatos |
| Leads por dia | Contatos por dia |
| Leads e vendas por dia | Contatos e vendas por dia |
| Meus leads | Meus contatos |
| Buscar leads | Buscar contatos |
| Lead qualificado | Oportunidade real (o mesmo termo que o Início já usa: "eram oportunidades reais") |
| Lead novo | Contato novo |
| Lead reativado | Contato que voltou a falar |
| Não é lead | Não é contato de venda |
| Nenhum lead no período. | Nenhum contato no período. |
| Nenhum lead com estes filtros | Nenhum contato com estes filtros |
| Sem lead no período | Nenhum contato no período (unifica as 3 variações) |
| Quem vira lead | Quem entra como contato |
| Mostrar / Esconder / Fechar painel do lead | Mostrar / Esconder / Fechar painel do contato |
| Responder sem abrir o lead | Responder sem abrir o contato |
| Quanto este lead pode valer, em reais. | Quanto este contato pode valer, em reais. |
| Frases que avançam o lead | Frases que avançam o contato |
| Registre campanhas e o gasto diário para medir custo por lead. | Registre campanhas e o gasto diário para medir o custo por contato. |
| Por que tenho mais cliques que leads? | Por que tenho mais cliques que contatos? |
| Qual link trouxe mais leads? | Qual link trouxe mais contatos? |
| Pergunte sobre seus leads… | ver exemplo 7 |
| Busco nas conversas, nos leads e nos links da sua empresa. | Busco nas conversas, nos contatos e nos links da sua empresa. |
| WhatsApp caiu, nenhum lead está entrando | WhatsApp desconectado: nenhum contato está entrando |

Não muda: a chave interna `QUALIFIED_LEAD` (aparece em 2 lugares como valor técnico, não como texto) e os nomes de variáveis e endereços da API.

### 3.4 "funil" → "Caminho até virar cliente" quando o texto é para o dono

| Onde | Hoje | Novo |
|---|---|---|
| `vendas/(funil)/page.tsx:92` | Funil de atendimento | Caminho até virar cliente |
| `dashboard/page.tsx:46` (aba) | Funil | Caminho até virar cliente |
| `dashboard/aba-funil.tsx:90` | Ainda não há funil para mostrar | Nenhum contato andou entre as etapas ainda |
| `dashboard/page.tsx:164` / `:333` | O funil não carregou agora. / Não foi possível carregar o funil agora | Não foi possível carregar o caminho até virar cliente. (unifica as duas) |
| `dashboard/resumo-simples.tsx:132` | Funil detalhado, horários, atendimento e vendas | Etapas, horários, atendimento e vendas |
| `ajustes/aba-operacao.tsx:84` | Sem gatilhos, o funil só anda quando alguém move o lead à mão. | Sem gatilhos, o contato só muda de etapa quando alguém o move à mão. |

A pasta interna `vendas/(funil)` não muda: não aparece no endereço.

### 3.5 Números sem comparação

O brief pede que todo número venha com comparação curta. Onde já existe período anterior calculado, a comparação entra com `variacao()`:

| Tela | Número | Comparação nova |
|---|---|---|
| Início, linha de baixo | cliques nos anúncios, em conversa, por conversa de anúncio, clientes | "−12% vs. período anterior" sob cada um (os quatro já existem em `comparacao` ou em `/metricas`) |
| Relatório | Leads, Clientes novos, Receita | já têm comparação: muda só o formato para o mesmo padrão |
| Anúncios | Investido, custo por conversa | usa `periodoEquivalente`, que já existe na tela |

Ficam sem comparação os números que não são do período: saldo da verba, seguidores do Instagram e quantidade de conexões.

### 3.6 Símbolos e frases genéricas

| Onde | Hoje | Novo |
|---|---|---|
| `conectar-whatsapp/[token]/conexao-pelo-link.tsx:77` | WhatsApp conectado ✓ | WhatsApp conectado |
| `dashboard/resumo-simples.tsx:161` | Prefixo "↗ " / "↘ " | Sinal no número ("+19%" / "−19%") |
| `anuncios/verba/page.tsx` e outros | "Sem base" | "—" com ⓘ: "Ainda sem dados para calcular." |
| `vendas/conversas/page.tsx:59` | título "Conversas" + "Nenhuma conversa ainda." | título "Conversas"; o vazio vai para o corpo da tela |

## 4. Como vai ser verificado

- Testes novos para `variacao()`, para o texto de "Poucos dados" e para a escolha da conversa mais urgente.
- Os testes de tela que procuram textos ("Leads", "Funil") serão atualizados.
- Lint, build e um passe no navegador pelas 5 áreas com o cliente de demonstração local, com captura de tela antes/depois de Início, Vendas, Anúncios e Links.
- Nada muda na API, salvo se a pergunta 3 abaixo pedir.

## 5. Perguntas

1. **"Lead qualificado"**: troco por "Oportunidade real", o mesmo termo que o Início já usa? A alternativa é "Contato qualificado".
2. **"Lead reativado"**: "Contato que voltou a falar" está bom, ou prefere algo mais curto, como "Voltou a falar"?
3. **Abrir a conversa mais urgente (exemplo 5)**: a lista de conversas já traz quem está esperando resposta, então isso fica só no painel, sem mudar a API. Ao abrir Conversas, a tela já entra nessa conversa. Concorda?
4. **Comparações na linha de baixo do Início (3.5)**: quatro números com "vs. período anterior" podem pesar a tela. Coloco a comparação nos quatro, ou só em clientes e custo por conversa?
5. **Telas da equipe** (Clientes, Saúde, Início da equipe): mantenho "lead" lá, já que é a equipe falando com a equipe?

## 6. Execução (02/12/2026)

Aprovado com "Pode aplicar", usando as sugestões das perguntas 1, 2, 3 e 5: "Oportunidade real", "Contato que voltou a falar", a conversa mais urgente abre sozinha e "lead" continua nas telas da equipe.

**O que foi feito**
- **Hero do Início:** agora tem 3 linhas (número, rótulo com ⓘ e "−15% vs. período anterior"). Abaixo ficam só "investido" e "por conversa de anúncio". "Clientes" (repetido), "cliques nos anúncios", "em conversa" e a frase "Funil detalhado…" saíram.
- **Peças novas:**
  - `lib/copy/numeros.ts`: `variacao()` é o formato único de comparação, com testes.
  - `lib/copy/pt-BR.ts`: textos novos do Início.
  - `components/ui/info.tsx`: o ⓘ, que usa o `Tooltip` que já existia.
  - `lib/conversas/urgente.ts`: escolhe a conversa mais urgente, com testes.
- **Os 8 exemplos do brief:**
  - Exemplo 3: o texto "Monte a sua visão…" já não existia desde a Fase 2.
  - Exemplo 5: Conversas abre a conversa mais urgente só em telas largas. No celular, abrir sozinha esconderia a lista.
- **Títulos:** 10 subtítulos saíram ou foram para o ⓘ. O cartão vazio do Instagram manteve a explicação, porque é ela que orienta a conectar.
- **"lead" → "contato":** cerca de 140 textos visíveis, incluindo frases montadas em fórmulas e a auditoria.
- **"funil" → "Caminho até virar cliente":** nos textos voltados ao dono.
- **Relatório:** Ticket médio, Custo por cliente e Retorno só aparecem quando há base. As comparações usam o formato novo.

**O que não muda de propósito**
- Os nomes das conversões enviadas ao Google e à Meta ("Lead qualificado"): são termos das plataformas, e a Meta está fora do escopo.
- O texto que vai para a IA do relatório (`lib/relatorio/dados.ts`).
- As chaves internas e os endereços.

**O que ficou para depois**
- **Comparação nos números pequenos do Início (3.5):** a API não devolve o período anterior do investido e do custo por conversa. Entra quando a Fase 4 montar o bloco "Dinheiro".
- **"Sem base" → "—" com ⓘ (3.6):** só foi tirado do Relatório. Nas abas detalhadas do Início continua.
- **Centralizar todos os 1.772 textos em `pt-BR.ts`:** só os textos novos foram para lá. Mover os outros não muda o que a pessoa lê e mexeria em quase todas as telas. Faço isso tela a tela, quando cada uma for redesenhada na Fase 4.

**Verificação**
- 243 testes passaram, o lint e os tipos estão limpos e o build está ok.
- No navegador, com o cliente de demonstração local, 16 telas responderam 200 sem "lead" visível.
- Conversas abriu sozinha na conversa que espera há mais tempo.
