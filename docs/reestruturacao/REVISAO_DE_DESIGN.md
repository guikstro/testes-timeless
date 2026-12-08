# Revisão de design, tela por tela (08/12/2026)

Feita no painel local com a conta de demonstração, em 1440 px, 1280 px e no
celular (375 px), nos modos escuro e claro. Cada item tem um número para
aprovar ou recusar.

**Aplicada em 08/12/2026** (todos os itens, menos o 35, que depende do Guilherme; o 12 recebeu a nota na coluna de vendas do Kanban).

Prioridade: **A** quebra ou confunde, **B** inconsistência visível, **C** acabamento.

## 1. Em todas as telas

| # | Prioridade | O que está | Proposta |
|---|---|---|---|
| 1 | B | O topo muda de tela para tela. Início: período à esquerda e sem título. Anúncios: nome do cliente, título e período à direita. Vendas confirmadas: título pequeno e outra frase grande embaixo. Links: título solto e período dentro do cartão. | Um cabeçalho único em todas as áreas: título à esquerda, período à direita, frase grande logo abaixo. |
| 2 | B | O período tem quatro formas: pílulas com "Personalizado" (Início, Anúncios), pílulas com "Todos" (Kanban), só 7/30/90 dias (Acompanhamento) e campos De/Até (Vendas confirmadas). | Usar o mesmo seletor em todas, com "Todos" só onde faz sentido. |
| 3 | B | A largura do conteúdo muda: Início numa coluna estreita no centro, Links centralizado em 1140 px, Ajustes recuado em relação a Conexões. | Duas larguras fixas: leitura (Início) e trabalho (tabelas e Kanban), sempre alinhadas à esquerda do menu. |
| 4 | B | As etapas têm dois nomes. Na conversa: Novo, Em atendimento, Qualificado, Reunião, Cliente. No Kanban: Novos, Em atendimento, Qualificados, Agendamentos, Vendas. | Um nome só para cada etapa, o mesmo no Kanban, na conversa, nos filtros e nos Links. |
| 5 | B | "Lead" ainda aparece ("Ver lead" em Vendas), no meio de telas que dizem "contato". | Trocar por "Ver contato". |
| 6 | C | Ninguém sabe quem está logado: o menu não mostra nome nem foto da pessoa, só "Sair". | Foto e nome no pé do menu, levando para Seu perfil. |
| 7 | C | "Soltar menu" no pé do menu não diz o que faz. | "Recolher menu" com ícone, ou esconder e usar só o atalho. |

## 2. Início

| # | Prioridade | O que está | Proposta |
|---|---|---|---|
| 8 | B | A frase diz "9 clientes", e a tabela de anúncios logo abaixo soma 3. A diferença é quem veio sem anúncio, mas a tela não diz. | Completar a frase: "9 clientes, 3 deles pelos anúncios", ou trocar a tabela por "de anúncio" no título. |
| 9 | C | O gráfico "Contatos por dia" não tem escala e as linhas são quebradas. | Linha suavizada, dois ou três valores de referência e o dia ao passar o mouse. |
| 10 | C | "Ver o anúncio" é um botão branco cheio, mais forte que a própria frase do cartão. | Botão secundário (contorno), deixando a frase como destaque. |

## 3. Vendas

| # | Prioridade | O que está | Proposta |
|---|---|---|---|
| 11 | A | Kanban em 1280 px: a coluna Vendas encosta na borda, os nomes cortam ("Gustavo Freit…") e as etiquetas "Morno · Atenção · Espera 11h" saem do cartão. | Colunas com largura mínima e rolagem lateral, etiquetas quebrando linha dentro do cartão. |
| 12 | B | O Kanban diz "Vendas 13 · R$ 40.350" e a aba Vendas diz "R$ 56.300 em 17 vendas" no mesmo período. Um conta quem chegou no período, o outro quando a venda foi feita. | Explicar na coluna ("de quem chegou nos últimos 30 dias") ou alinhar a regra. Decisão sua. |
| 13 | B | Conversas: a conversa aberta não fica marcada nem visível na lista (estava lá embaixo). | Abrir a primeira da lista, marcar a selecionada e rolar até ela. |
| 14 | B | Conversas: o ponto vermelho ou verde abaixo da foto não diz o que é (é "sem resposta há mais de 30 minutos"). | Trocar por um texto curto ("Esperando 2 h") ou mostrar a explicação ao passar o mouse. |
| 15 | C | Kanban: "Desconhecida" como origem em quase todos os cartões ocupa uma linha sem informar nada. | Esconder a origem quando for desconhecida. |
| 16 | C | Vendas: "Nada esperando confirmação." fica solto à direita, longe de tudo. | Juntar à aba "A confirmar" como contador. |

## 4. Anúncios

| # | Prioridade | O que está | Proposta |
|---|---|---|---|
| 17 | B | O formulário "Declare a verba deste período" fica no meio, entre o saldo e as campanhas, e aparece igual na aba Extrato. As campanhas ficam lá embaixo. | Deixar a verba só no Extrato, ou fechada num botão "Declarar verba". |
| 18 | B | Os campos da verba mostram "5.000,00" e "Setembro" num tom que parece valor já preenchido. Em dezembro, "Setembro" confunde. | Exemplo mais claro e com o mês atual. |
| 19 | B | Na tabela, a "foto" da campanha é uma caixa com o texto "Facebook e Instagram", que parece imagem quebrada. | Ícone da rede no lugar, ou a capa do anúncio quando houver. |
| 20 | C | O cartão da Meta diz "0 conversas", e a tabela diz "A Meta registrou 61 conversas iniciadas". | Usar o mesmo número nos dois, ou dizer de onde vem cada um. |
| 21 | B | Links: os filtros Google, Instagram e Facebook mostram 0, mas os links se chamam "Campanha Google" e "Bio do Instagram". A rede não foi escolhida ao criar. | Pedir a rede ao criar o link e mostrar "Sem rede" no filtro. |
| 22 | C | Links: no mapa, o último estado (RS) encosta no limite do cartão no computador. | Mais espaço embaixo do mapa. |

## 5. Acompanhamento

| # | Prioridade | O que está | Proposta |
|---|---|---|---|
| 23 | B | Abre em 7 dias, as outras áreas em 30. | Seguir o período global. |
| 24 | C | Um item marcado "Pronto" diz "Falta a foto da equipe para publicar". | Criar a situação "Esperando o cliente" para entregas paradas por algo do cliente. |

## 6. Ajustes e personalização

| # | Prioridade | O que está | Proposta |
|---|---|---|---|
| 25 | A | O cliente vê detalhes internos da Timeless: "Gemini na camada gratuita", "a cota grátis do Google é dividida entre todos os clientes", "a chave ainda não foi colocada no servidor" e o campo "Pedidos por dia". | Mostrar ao cliente só "Usar a IA nesta conta". Cota e situação da chave ficam na Saúde, só para a equipe Timeless. |
| 26 | B | Ajustes tem dois níveis de abas, e a aba "Negócio e equipe" esconde Marca, Seu perfil, Segurança e Auditoria. | Um nível só: Conexões, Negócio, Equipe, Marca, Notificações, Seu perfil, Segurança, Auditoria. |
| 27 | B | Conexões: cinco nomes de situação ("Conectado", "Em uso", "Não usado", "Não conectado", "Disponível"). | Três: "Funcionando", "Com problema", "Não conectado". |
| 28 | B | Conexões: o Instagram usa o ícone da Meta, igual ao Meta Ads. O WhatsApp conectado continua dizendo "Conecte um número…". | Ícone do Instagram; texto do WhatsApp conforme a situação. |
| 29 | B | Marca: há dois jeitos de pôr a logo (enviar imagem e "Endereço da logo") em seções diferentes. | Só enviar imagem, e o endereço como opção avançada. |
| 30 | B | Marca: a prévia tem um botão verde vazio, sem texto, e as miniaturas dos estilos aparecem todas escuras ("Quente, papel creme" aparece marrom-escuro). | Prévia com texto no botão; miniaturas no modo claro e no escuro. |
| 31 | C | Marca: o estilo salva ao clicar e a cor só com "Salvar identidade". | Os dois salvam do mesmo jeito. |
| 32 | C | Marca: o link de entrada leva um código longo (`/login?marca=6969480d-…`). | Endereço curto com o nome do cliente (`/entrar/demonstracao`). |
| 33 | C | Seu perfil: não dá para mudar nome nem e-mail, e o tema são três ícones pequenos sem nome. | Nome e e-mail editáveis; tema com rótulo. |
| 34 | C | Entrada: "Bem-vindo de volta, visitante" e "Não é você?" aparecem para quem nunca entrou. | Sem nome conhecido, só "Entrar". |
| 35 | — | Logo de produção perdida e escolha de quais estilos ficam. | Depende de você (já estava pendente). |

## 7. Celular

| # | Prioridade | O que está | Proposta |
|---|---|---|---|
| 36 | A | A barra de busca do topo começa fora da tela (23 px cortados à esquerda) em todas as telas. | Corrigir o recuo do topo. |
| 37 | B | Os seletores em pílula (período, abas de Vendas, abas de Ajustes) quebram em duas ou três linhas e viram uma bolha. | Rolagem lateral numa linha, ou um menu de escolha. |
| 38 | B | Tabelas (Vendas confirmadas) espremem os nomes em duas linhas e somem com colunas. | No celular, cada venda vira um cartão. |
| 39 | C | O nome do cliente não aparece em lugar nenhum no celular. | Logo e nome no topo. |

## Observação

O círculo com "N" no canto das telas é o indicador do Next.js no ambiente
local. Não aparece em produção.
