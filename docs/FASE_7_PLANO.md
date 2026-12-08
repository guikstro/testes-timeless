# Fase 7: Início novo e a Sky

Aprovado pelo Guilherme em 08/12/2026 ("tá ótimo então") sobre o protótipo
`docs/fase-7/inicio-sky.html`. Para ver o protótipo: `node docs/fase-7/servidor.mjs`
e abrir http://127.0.0.1:3013/inicio-sky.html (números da Quezado como exemplo,
nada vem do banco).

## Situação (08/12/2026)

- **7A e 7B publicadas** (`deploy-gratuito` = `13e5367`, `/health/versao` confirmado, CI verde, Vercel pronta). Migration `20261208120000_sky` com `down.sql`.
- Conferido no preview local (API 3011, web 3012) com a conta de demonstração: jornada, maior perda, gráficos, gaveta com 6 de 17 peças liberadas, salvar pela conta, ⌘K com a Sky, tema claro e escuro.
- Ajustes feitos na conferência: o marcador "maior perda" desce e vai para a esquerda entre clique e conversa, e sobe entre conversa e cliente, para não cobrir as estações; "Interesse real" só entra no funil quando não fica abaixo dos clientes (a etapa vem só das campanhas com etapa marcada); a etiqueta da perda é só texto em vermelho, sem caixa.
- **7C (voz) pendente:** falta a `FISH_AUDIO_API_KEY` no `.env` e no Render.

O que ele pediu, nas palavras dele:
- "preciso de um dashboard de verdade, gráficos mesmo e esse início está bem ruim"
- "dar um nome a nossa IA para ter um branding ... o nome dela pode ser Sky"
- "uma hero nova, peças se movimentando, design forte e que lembre da nossa plataforma"
- personalização da Sky que "você consiga com o tempo", "usando o sistema e não simplesmente escolher"
- personagem com formato próprio, "menos parecido com Claude Code"
- voz masculina ou feminina, conversa por áudio, "use o Fish Audio para isso" (não a voz do navegador)

## 7A. Início novo do cliente (`dashboard/inicio`)

Troca o Início simples da Fase 6 pelo do protótipo, com dados reais do período escolhido.

- **Hero:**
  - Etiquetas mono: "Resumo / 01" e "Ao vivo".
  - Grade fina com marcas "+", grão e borda pontilhada (dither) na cor da marca do cliente.
  - Frase grande com o resultado do período. Linha de apoio com investido e custo por conversa de anúncio. Três mini números: cliques reais, tempo para responder, esperando.
- **Jornada animada:**
  - Quatro estações em 3D: investido, cliques, conversas de anúncio e clientes.
  - Trilha tracejada com partículas de luz, sem etiquetas de texto andando, que ele reprovou.
  - Indicador vertical "−N aqui · maior perda" no trecho com mais perda.
  - Respeita `prefers-reduced-motion` e a chave "Movimento".
- **02 O que fazer:** "Precisa trocar" e "Para hoje", que já existem na Fase 6, no novo visual.
- **03 Números:**
  - Quatro cartões com sparkline: investido, contatos, custo por contato e clientes.
  - Contatos por dia, com o período anterior tracejado e dica ao passar o mouse.
  - Rosca "De onde vieram", funil em barras com % de perda, medidor de atendimento e links rastreáveis.
  - Tudo em SVG próprio, sem biblioteca nova, como o resto do painel.
- **Sem caixas marrons:** ênfase só pela tinta e pelo ponto.

## 7B. A Sky

- **Componente `Sky` no web:**
  - Desenho em pixel de `desenhaSky` do protótipo, em TS: nuvem que flutua, contorno, quatro tons, brilho e estrelinha.
  - Olhos com brilho, sorriso, boca ao falar e piscada.
  - Cores: a do cliente vem de `brandColor`.
- **Onde aparece:**
  - Barra ⌘K ("Pergunte à Sky").
  - Caixa de pergunta da hero, com placeholder digitando e chips.
  - Respostas do chat.
  - Gaveta "A sua Sky".
- **Nome e jeito:** "Sky" por padrão; o cliente pode renomear. O jeito de responder (direta, equilibrada ou detalhada) e o tratamento entram no prompt do `chat.service`.
- **Personalização por cliente:**
  - Campo `sky Json?` em `Organization`, com migration e `down.sql`.
  - Guarda cor, olhos, acessório, bochechas, nome, tom, tratamento, voz e movimento.
  - Vale para toda a equipe da conta.
- **Peças só por conquista:**
  - `GET /sky/conquistas` calcula o progresso a partir dos dados reais. O `PATCH /sky` recusa peça trancada.
  - Metas do protótipo e de onde vem cada número:

    | Peça | Meta | Fonte |
    |---|---|---|
    | Nuvem | uma semana usando o painel | dias com login |
    | Sua marca | conectar o Google Ads | conexão |
    | Aurora | 50 conversas respondidas em até 15 min | tempo de primeira resposta |
    | Noite | painel aberto em 20 dias | dias com login |
    | Pôr do sol | primeira venda pelo funil | etapa ganha |
    | Feliz | 10 conversas respondidas no mesmo dia | mensagens enviadas |
    | Focada | pausar ou ajustar campanha pelo painel | auditoria |
    | Piscadinha | 5 retornos marcados | `proximaAcaoEm` |
    | Calma | fila de espera zerada | esperando resposta |
    | Óculos | card do mês baixado | **registrar o download** |
    | Boné | 3 links rastreáveis | links |
    | Gorro | usar o painel em dezembro | sazonal |
    | Cachecol | 30 dias seguidos | dias com login |
    | Fone | conversar com a Sky por voz | **registrar na 7C** |
    | Laço | convidar alguém da equipe | convites |
    | Coroa | 10 clientes fechados | vendas |
    | Bochechas | responder em menos de 1 min | tempo de primeira resposta |

    O que não tem dado hoje (em negrito) passa a ser registrado.
  - Peças trancadas aparecem com cadeado e progresso, com o selo "Nova" na recém-ganha e o aviso "A Sky ganhou o …".

## 7C. Voz da Sky (Fish Audio)

- **Rotas na API:**
  - `POST /sky/fala` (texto → mp3).
  - `POST /sky/ouvir` (áudio webm → texto, ASR em pt).
  - `GET /sky/vozes` (vozes em português, separadas em feminina e masculina, com cache).
  - Base: `docs/fase-7/servidor.mjs`.
- **Chave:** `FISH_AUDIO_API_KEY` e `FISH_AUDIO_MODELO` (já no `.env.example`). O Guilherme cola a chave no `.env` e no Render. Sem a chave, a Sky segue só por texto.
- **Custo:** o Fish Audio é pago por uso. Limite diário de falas por cliente, no mesmo modelo do `iaLimiteDiario`, e texto falado de até 600 caracteres.
- **Conversa por voz:** ouve, para no silêncio (1,2 s), transcreve, responde pelo chat real, fala e volta a ouvir. O microfone liga e desliga o modo conversa.

## Ordem e publicação

1. 7A e 7B sem a parte de voz, numa branch `fase-7-sky`.
2. 7C quando a chave estiver colada.

Testes de API (conquistas, trava de peça) e do web (desenho e progresso). Publicação pelo fluxo da `PASSAGEM.md`, com autonomia desde 07/12/2026.
