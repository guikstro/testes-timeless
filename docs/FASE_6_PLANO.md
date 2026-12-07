# Fase 6: avisos, ligação com o CRM do cliente, novo desenho e acesso do cliente

Proposta de 07/12/2026, para aprovação. Nada foi construído ainda.

## 1. O que foi pedido

1. Mudar o Início (não gosta do hero; o que está embaixo deveria vir em cima).
2. Mudar Conversas sem virar um CRM.
3. Avisar por e-mail e por WhatsApp quando alguém entrar em contato.
4. Um cliente usa Pluga, BotConversa e n8n para avisar quem chega no CRM dele.
   Dois caminhos possíveis: substituir isso pelos avisos daqui, ou continuar
   com o CRM dele e ligar o painel a ele.
5. Novo desenho em todas as abas.
6. Dar acesso ao cliente para acompanhar o trabalho: site, Instagram e tráfego.

## 2. O que já existe e será reaproveitado

- Aviso por e-mail de contato novo e queda do WhatsApp (`notifications.service.ts`,
  `avisoPorEmail`). Hoje vai para uma lista única (`AVISO_EMAIL_PARA`), igual para
  todos os clientes, e o envio está em modo `registro` (só escreve no log).
- Aviso pelo app ntfy (`AVISO_EXTERNO_URL`) e push no navegador, por organização.
- Envio de mensagem pelo WhatsApp conectado (`WhatsAppSendService`).
- Papéis OWNER, ADMIN e MEMBER, e MEMBER com áreas escolhidas (`docs/PERMISSOES.md`).
- Não existe webhook de saída nem de entrada para CRM.

## 3. Proposta, em quatro partes

### 6A. Avisos por cliente (e-mail e WhatsApp)

- Em Ajustes, um bloco "Avisos": quem recebe (e-mails e números de WhatsApp),
  e quando (contato novo, contato esperando mais de X horas, venda marcada).
- A mensagem traz nome, telefone, de onde veio (campanha, anúncio ou link) e o
  botão para abrir a conversa no painel.
- E-mail: provedor com camada grátis (Resend, 3.000 por mês, ou Gmail com senha
  de app, 500 por dia). Exige um remetente com domínio próprio para não cair no spam.
- WhatsApp: duas opções, a decidir.
  - Pelo número da Timeless (uma sessão de WhatsApp só para avisos). O cliente
    recebe "Novo contato do anúncio X" vindo da Timeless.
  - Pelo próprio número conectado do cliente, mandando para o celular do dono
    ou da equipe dele.

### 6B. Ligação com o CRM do cliente (n8n, Pluga, BotConversa)

O painel não vira CRM: ele prova a origem e mede o resultado; o CRM continua
sendo onde o cliente trabalha o contato.

- **Saída:** a cada contato novo (e, se quiser, a cada qualificado e venda), o
  painel envia os dados para um endereço que o cliente cola em Ajustes (webhook).
  O n8n ou a Pluga recebem e jogam no CRM. A grande diferença para hoje é que o
  contato chega ao CRM já com a origem: campanha, anúncio, palavra-chave, link.
- **Entrada:** um endereço do painel para o CRM avisar "virou venda, R$ X". Assim
  o resultado volta para o painel sem ninguém marcar venda duas vezes.
- Cada envio fica registrado (enviado, falhou, tentou de novo), com assinatura
  para o CRM saber que veio do painel.
- Se o cliente preferir largar a Pluga e o BotConversa, os avisos da 6A cobrem
  o "avisar quem chega", e o webhook de saída fica desligado.

### 6C. Novo desenho: Início, Conversas e depois as outras abas

- **Início:** o caminho anúncio → conversa → cliente, de onde vêm e anúncios sobem
  para o topo. O número grande do hero sai ou vira uma linha. Primeiro faço duas
  versões em imagem para você escolher, depois mexo no código.
- **Conversas, sem CRM:** uma lista de quem chegou, de onde veio e se já foi
  respondido. Só três situações: novo, respondido, virou cliente. Sem etapas,
  tarefas ou funil de vendas. O Kanban sai do menu (ou fica só para quem pedir).
- **Outras abas:** o mesmo desenho aplicado aba por aba, depois que o Início for aprovado.

### 6D. Acesso do cliente para acompanhar o trabalho

- Um papel novo, "Cliente", só de leitura: vê os números e o acompanhamento,
  não mexe em ajustes, verba nem campanhas.
- Uma área "Acompanhamento", com três trilhas:
  - **Tráfego:** o que o painel já mede (investimento, contatos, clientes, campanhas).
  - **Site:** entregas e alterações registradas pela equipe (o que foi feito, quando, status).
  - **Instagram:** posts publicados e agendados, registrados pela equipe.
- Em cada trilha, a equipe registra "o que fizemos esta semana" em poucas linhas.

**Atenção:** os números do Instagram (alcance, seguidores) dependem da integração
com a Meta, que está fora do escopo pela regra atual. Sem ela, a trilha do
Instagram é preenchida pela equipe (posts e links), sem métricas automáticas.

## 4. Ordem sugerida

1. 6A e 6B juntas: dão resultado rápido para o cliente do n8n.
2. 6C: Início e Conversas, com as imagens para aprovação antes do código.
3. 6D: o acesso do cliente, já com o desenho novo.
4. 6C nas outras abas.

Cada parte tem plano, OK e "pode subir" separados, como nas fases anteriores.

## 5. Perguntas

1. Qual cliente usa Pluga, BotConversa e n8n, e qual é o CRM dele?
2. Ele quer continuar no CRM (ligamos o painel) ou trocar pelos avisos daqui?
3. O aviso de WhatsApp sai do número da Timeless ou do número do cliente?
4. Na área de acompanhamento, o Instagram pode ficar sem métricas automáticas,
   ou liberamos a integração com a Meta para isso?

## 6. Respostas dele (07/12/2026)

- **CRM:** "da forma que você achar mais interessante e pode poupar dinheiro pra eles".
  Decisão: o painel substitui a Pluga e o BotConversa no "avisar quem chega"
  (avisos da 6A) e manda o contato, já com a origem, direto para o CRM (webhook
  de saída da 6B). Se o CRM não aceitar webhook, o n8n fica no meio (grátis
  quando instalado por conta própria). Falta saber qual é o CRM.
- **WhatsApp dos avisos:** sai do número da Timeless.
- **Instagram:** liberar a integração com a Meta para as métricas do
  acompanhamento (exceção à regra "Meta fora do escopo", só para isso).
- **Começo:** pelo desenho do Início (6C), com duas versões para ele escolher.

## 7. Plano da 6A: avisos por cliente (aprovado e feito em 07/12/2026, branch `fase-6-avisos`)

### O que o cliente vê
Em **Ajustes > Notificações**, um bloco "Avisos fora do painel":
- **Quem recebe:** até 5 pessoas, cada uma com nome, e-mail e/ou WhatsApp, e um
  botão "Enviar teste" ao lado.
- **Quando avisar** (cada pessoa escolhe):
  - Contato novo, com nome, telefone, de onde veio (campanha, anúncio, termo) e o link da conversa.
  - Contato esperando resposta há mais de X minutos (15, 30, 60; padrão 30).
  - Reunião marcada.
  - Venda provável vista pela IA (para confirmar) e venda confirmada.
  - WhatsApp do cliente desconectado.
- **Horário de silêncio** para o WhatsApp (padrão 22h às 7h): o que chegar
  nesse horário vai num resumo às 7h. O e-mail sai na hora.
- **Sem enxurrada:** um aviso por contato e por tipo; mais de 5 contatos novos
  em 10 minutos viram um aviso só, com a lista.

### Como sai
- **WhatsApp:** pelo número da Timeless, numa conexão só para avisos, ligada
  em Admin pela equipe (QR Code, igual ao do cliente). Nenhuma conexão de
  cliente é usada nem mexida. Mensagem curta, sem emoji, por exemplo:
  "Timeless | Quezado: novo contato, Maria Souza (85) 9xxxx, veio do anúncio
  Divórcio Fortaleza. Abrir: <link>".
- **E-mail:** pelo SMTP que já existe no código (`EMAIL_TRANSPORTE=smtp`).
  Custo zero com uma conta Gmail da Timeless e senha de app (até 500 por dia),
  sem precisar de domínio. Com domínio próprio, dá para trocar pelo Resend depois.
- Cada envio fica registrado (enviado, falhou, tentou de novo) e aparece na tela,
  como no CRM.

### Técnica
- Tabelas novas `destinatarios_de_aviso` e `avisos_enviados` (migration com `down.sql`).
- O aviso de "esperando resposta" ganha uma verificação a cada 5 minutos.
- Os avisos de hoje para a lista única `AVISO_EMAIL_PARA` continuam para a equipe Timeless.
- Variáveis novas no `.env.example`: `AVISOS_WHATSAPP_INSTANCIA` (nome da conexão de avisos).

### O que depende do Guilherme
1. Um número de WhatsApp da Timeless só para avisos (um chip à parte é o mais
   seguro: se o WhatsApp restringir o número por envio automático, não afeta o
   número principal). A conexão é feita por ele, lendo o QR Code no Admin.
2. Uma conta Gmail da Timeless com verificação em duas etapas e uma senha de
   app, colada por ele no Render.
3. Nenhum aviso sai para cliente antes de ele cadastrar as pessoas e mandar o teste.

### Como ficou (07/12/2026)

- Cliente: Ajustes > Notificações, bloco "Avisos fora do painel" logo abaixo do título.
- Equipe Timeless: Saúde, bloco "Número dos avisos" (o site de Admin separado está desligado; tudo da plataforma fica no painel principal).
- Teste local: e-mail registrado no log (sem SMTP); WhatsApp responde que o número da Timeless não está conectado.

## 8. 6D: acesso do cliente (aprovado e feito em 07/12/2026, branch `fase-6-avisos`)

Mockup aprovado: `docs/fase-6/acompanhamento.html`.

### Como ficou

- **Papel "Cliente"** (`MembershipRole.CLIENTE`): só leitura. Vê Início, Vendas
  (só a lista de vendas confirmadas), Anúncios e Acompanhamento. Sem Ajustes,
  Kanban e Conversas. As capacidades ficam em `SO_ACOMPANHA`
  (`apps/api/src/common/permissoes/capacidades.ts`); o menu vem de
  `TELAS_DO_CLIENTE` e de `soAcompanha` na sessão.
- **Convite:** Equipe > Adicionar pessoa > "Um cliente, só para acompanhar"
  (sem áreas; a API recebe `papel: "CLIENTE"`).
- **Quem escreve:** só a equipe Timeless dentro do cliente (impersonação). A
  capacidade `acompanhamento.manage` não vem de papel nenhum: é dada só a quem
  está com `impersonating`. Dono e administrador do cliente só leem.
- **Tela `/acompanhamento`:** período 7, 30 ou 90 dias; frase do topo (o que a
  equipe fez e quantos contatos os anúncios trouxeram, sem falar de zero); aviso
  "Aguardando você" com tudo que está esperando o cliente, de qualquer data;
  "O que fizemos" com as notas; trilhas Tráfego (números do período e a origem
  que mais trouxe), Site (entregas com situação) e Instagram (números da
  integração, quando conectada, e os posts registrados).
- **Registros** (`registros_de_acompanhamento`): nota (qualquer trilha), entrega
  (Site) e post (Instagram); situações Pronto, Em andamento, Aguardando você,
  Agendado e No ar. Remoção é lógica (`deleted_at`).
- Migration `20261208110000_acompanhamento_do_cliente`, com `down.sql` (volta
  quem é Cliente para Membro sem áreas e recria o enum sem CLIENTE).
