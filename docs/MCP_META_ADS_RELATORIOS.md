# MCP do Meta Ads nos relatórios

O MCP oficial da Meta (`https://mcp.facebook.com/ads`) deixa o Claude ler as
contas de anúncio direto, sem exportar CSV. É gratuito e entra com o login do
Facebook Business de quem autoriza.

Ele é usado **pelo Claude, para montar os relatórios**. Não entra no painel:
a integração do painel com a Meta continua fora do escopo, e nenhum cliente é
desconectado de nada.

## Ligar (uma vez, feito pelo Guilherme)

1. O servidor já está configurado no Claude Code com o nome `meta-ads`.
2. Numa sessão do Claude Code, rodar `/mcp`, escolher `meta-ads` e autorizar
   com a conta do Facebook Business que gerencia as contas de anúncio da
   Quezado e da Doca.
3. Dar acesso só às contas de anúncio dos clientes. O Claude não faz o login
   nem recebe senha: a autorização é feita na tela da Meta.

## Uso nos relatórios

Pedir ao Claude, por exemplo:

- "Puxe do Meta Ads o investimento, alcance, cliques e conversas iniciadas da
  conta da Doca no mês passado, por campanha."
- "Compare o custo por conversa da Quezado nas últimas 4 semanas com as 4
  anteriores e diga qual anúncio puxou o resultado."

Regras:

- **Só leitura.** Pausar, ativar ou mudar orçamento pelo MCP só com pedido
  explícito do Guilherme, cada vez.
- Os números do MCP substituem os CSVs exportados à mão. O estilo aprovado do
  relatório mensal da Doca continua o mesmo (base agosto V7).
- Vendas e contatos continuam vindo do painel (Conversas e Vendas), que sabe
  o que virou cliente. O MCP traz o lado dos anúncios: investimento, entrega e
  cliques.
- Conferir o período e a conta antes de citar qualquer número.

## Gemini e Muse

- **Gemini** continua sendo a IA do painel: lê as conversas, move o Kanban e
  transcreve os áudios na mesma chamada, dentro da cota gratuita.
- **Muse** (Meta AI) tem API paga; não entra no painel por enquanto.
