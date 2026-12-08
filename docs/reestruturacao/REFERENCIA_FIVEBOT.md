# Fivebot como referência

Fonte: https://fivebot.app (lido em 08/12/2026). É um app de Mac com bots que
prospectam no WhatsApp. O público e o produto são outros, mas o jeito de
mostrar resultado e o visual servem ao painel.

## O que o Fivebot faz

- Uma frase vira trabalho: a pessoa escreve "Quero clínicas de estética em
  Palmas" e o time de bots divide o trabalho.
- Mensagens com fatos reais do negócio, uma por vez, em horário comercial, com
  parada imediata quando pedem.
- "Assumir o controle": um clique e o bot para naquela conversa.
- Território: cada empresa é um ponto no mapa da cidade, com a cor da etapa do
  funil. Ao lado, a legenda com a contagem por etapa (Extraída 28, Lead 27...).
- Time com nome e função (Romeu gerente, Caio prospecção, Bela primeiro
  contato, Otto follow-up).
- Card de conquistas para baixar e postar: "Abordou 260, recebeu 16 respostas e
  ganhou 1 negócio", com nível.
- "Faça a conta": quatro números da pessoa viram a receita do mês, com o aviso
  "não é promessa de resultado".
- Dúvidas respondidas com franqueza (sobre banimento: "nenhum sistema pode
  prometer que não").

## O visual

- Fundo quase preto (#0B0B0B), com brilhos de cor fracos nos cantos.
- Antes de cada título, um rótulo pequeno em maiúsculas e fonte mono, com um
  ponto colorido ("● O TERRITÓRIO").
- Títulos enormes, curtos, em duas linhas. Texto de apoio cinza logo abaixo.
- Estado mostrado por um ponto colorido e pela cor do texto, nunca por uma
  caixa pintada. A legenda do mapa é uma lista de pontos com números.
- Cartões escuros com borda fina e muito espaço interno.
- Barra de pedido no centro da tela, como campo de conversa.

## O que dá para trazer ao painel

Em ordem de ganho para o cliente:

1. **Card do mês para baixar** (Acompanhamento ou Início). "Em novembro: 95
   contatos, 21 clientes, R$ 56.300 em vendas", com a marca do cliente. Serve
   para o cliente postar e para a Timeless mostrar resultado. Só dados do
   próprio cliente.
2. **Mapa dos contatos por cidade com a cor da etapa** (Links). Hoje o mapa é
   por estado e mostra só cliques. A versão nova pinta cada cidade pela etapa
   mais avançada e mostra a legenda em pontos com números, como o Território.
3. **Simulador de verba** (Anúncios). "Com R$ X por mês, no seu custo por
   contato e na sua taxa de fechamento, vêm cerca de N contatos e M vendas."
   Usa as taxas reais do período, com o aviso de que é simulação.
4. **Lembrete de retorno** (Conversas e Kanban). Para quem está "Esperando",
   um lembrete no horário comercial do escritório. Sem mensagem automática:
   só avisa a equipe.
5. **Rótulo com ponto antes dos títulos de seção**, no lugar de caixas de
   destaque. Já combina com a retirada do marrom.
6. **Pergunta como ação central no Início**: a barra "Pergunte" maior, logo
   abaixo da frase, como a barra "Quero..." do Fivebot.

Não trazer: mascotes (regra de sem imagem gerada e identidade da Timeless),
níveis e patentes (não combina com escritório de advocacia), envio automático
de mensagens (fora do escopo e arrisca o número do cliente).

## Situação

As seis ideias acima foram implementadas e publicadas em 08/12/2026
(`deploy-gratuito` = `423e5fe`). Detalhes em `PASSAGEM.md`, seção 1.
