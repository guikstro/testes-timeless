# Fase 4: design premium e marca do cliente

Branch `fase-4-design`, criada a partir de `fase-3-textos`. Nada foi aplicado ainda. Este documento é o plano para aprovação.

## 1. O que o pedido traz (PROMPT_ORIGINAL, Fase 4)

- **4.1 Direção visual:** premium, minimalista, editorial (referências: Linear, Mercury, Stripe, Attio, Vercel/Raycast).
  - Microinterações em 150 a 200 ms e skeletons.
  - 3D com moderação: o "funil vivo" e o mapa de cidades.
  - Lighthouse ≥ 85 no Início, celular, claro e escuro.
- **4.2 Início:** nesta ordem: saúde das conexões → dinheiro → urgência → o que fazer → verba → gráfico com comparação.
- **4.3 Marca do cliente:** logo, foto de perfil, cor de destaque, estilos (Editorial, Tech, Quente), tema por usuário, e login e PDF com a marca.

## 2. O que já existe (e não precisa ser refeito)

| Pedido | Já existe | Onde |
|---|---|---|
| Logo do cliente | Upload, validação de imagem e uso no menu e no relatório | `ajustes/logo-upload.tsx`, API `organizations/upload` |
| Cor de destaque | 7 cores prontas, cor livre e contraste corrigido sozinho (clareia no tema escuro e escolhe a cor do texto) | `ajustes/brand-form.tsx`, `lib/brand.ts` |
| Claro, escuro e automático | Sim, mas salvo **no navegador**, e não por usuário | `components/theme-toggle.tsx` |
| Tokens e componentes | Design system documentado, com catálogo em `/design` | `docs/DESIGN_SYSTEM.md`, `components/ui` |
| Movimento | Animações de entrada em CSS, número que conta (`count-up`), `prefers-reduced-motion` respeitado | `globals.css`, `components/ui/count-up.tsx` |
| Skeletons | Sim, já usados no lugar de spinners | `components/ui/skeleton.tsx` |
| Dados do Início novo | Saúde das conexões, esperando resposta, saldo da verba e as métricas da Fase 1 já existem na API | `connection-status.tsx`, `/verbas/resumo`, `/metricas` |

Não há Framer Motion nem biblioteca 3D no projeto. O painel depende só de Next, React e `qrcode`.

## 3. O plano, em três entregas

Cada entrega é publicada só com o seu "pode subir".

### 4A. O Início na ordem nova (maior valor, sem migration)

A hero da Fase 3 continua como está. O Início fica assim, de cima para baixo:

1. **Saúde (só com problema):** uma faixa com "Google Ads sem atualizar há 2 dias" e o botão "Verificar". Sem problema, não aparece nada.
2. **Hero:** o número de clientes, como hoje (3 linhas).
3. **Dinheiro:** 3 números: investido, custo por cliente e retorno. Cada um com "−x% vs. período anterior".
   - Receita e retorno só aparecem quando houver a 1ª venda com valor, a mesma regra do Relatório.
   - Precisa de um ajuste pequeno na API para devolver o período anterior desses números. É o que ficou pendente da Fase 3.
4. **Urgência:** "7 pessoas esperando resposta", com o botão "Responder", que abre a conversa mais urgente (já existe).
5. **O que fazer:** até 3 recomendações, por regra simples, até a IA da Fase 5:
   - campanha que gastou mais de R$ 150 sem conversa no período;
   - contato esperando há mais de 24 horas;
   - verba que acaba em menos de 5 dias.
6. **Verba:** saldo e "dura mais 9 dias", só quando há conta de anúncio.
7. **Gráfico do período** com a linha tracejada do período anterior. O gráfico de contatos por dia já existe: entra a comparação.

O que hoje está em "Ver mais" (caminho, origem e anúncios) continua em "Ver mais".

### 4B. Acabamento visual (sem migration)

- Uma passada de tipografia e respiro nas 5 áreas, seguindo o design system. Cada tela recebe uma captura antes/depois.
- Kanban no estilo Attio: cartões mais baixos, nome e valor em destaque, origem como texto pequeno, colunas com a contagem no topo.
- Microinterações em CSS, sem biblioteca nova:
  - números contando ao carregar (o componente já existe);
  - pulso sutil na faixa de espera;
  - confirmação animada quando uma venda é detectada;
  - transições de 150 a 200 ms.
- Lighthouse ≥ 85 no Início, medido no build de produção local, e o resultado anotado aqui.

### 4C. Marca do cliente (pede migration)

- **Foto de perfil:** de quem usa e de cada membro da equipe, com corte circular e compressão no navegador antes de enviar.
  - Migration: `User.avatarUrl`, com `down.sql`.
- **Tema por usuário:** salvo na conta, valendo em qualquer aparelho.
  - Migration: `User.tema` (claro, escuro ou automático), com `down.sql`.
- **Estilos:** Editorial (preto e branco, serifa nos títulos), Tech (o atual, refinado) e Quente (tons terrosos). Feitos só com variáveis de CSS, sem duplicar telas.
  - Migration: `Organization.estilo`, com `down.sql`.
- **Login e PDF com a marca:** o login de quem chega por um convite ou link do cliente mostra a logo e a cor dele. O PDF do Relatório já usa a logo; passa a usar a cor e o estilo.

## 4. Perguntas

1. **"Funil vivo" 3D no Início:** você reprovou o funil 3D da hero em 02/12. Minha sugestão é não ter 3D no Início, porque ele pesa no celular e ameaça o Lighthouse ≥ 85. O caminho até virar cliente continua em barras 2D que se preenchem ao carregar, proporcionais aos números reais. Concorda em tirar o 3D?
2. **Mapa das cidades dos cliques:** faço em 2D (mapa do Brasil em SVG, pontos proporcionais aos cliques), dentro de Anúncios → Links, ou deixo para depois?
3. **Framer Motion:** as animações pedidas cabem em CSS, que já está no projeto, sem somar cerca de 50 KB ao painel. Sigo só com CSS?
4. **Onde guardar as fotos (importante):** hoje a logo é gravada no disco do servidor da API. No plano gratuito do Render, esse disco é apagado a cada publicação. Ou seja, logos enviadas em produção podem já ter sumido. Para as fotos de perfil, e para consertar a logo, sugiro o armazenamento do Supabase, que já usamos para o banco e é gratuito até 1 GB.
   - Isso pede uma chave nova no `.env` do Render, que você cola, como fazemos com a `DATABASE_URL`.
   - Pode ser?
5. **Estilos:** faço os três (Editorial, Tech e Quente) ou começo por Tech e Editorial e deixo Quente para depois?
6. **Ordem das entregas:** 4A → 4B → 4C, cada uma com o seu "pode subir"? A 4C é a única com migration no banco de produção.
7. **"O que fazer":** as três regras do item 5 da 4A servem para começar, ou há outra situação que você quer que o painel aponte?

## 5. Respostas do Guilherme (02/12/2026)

1. **3D:** "quero algo diferente, mas esse funil 3d não funcionou". O caminho até virar cliente ganha um visual novo, que não é funil 3D nem barras simples. Mostro antes de fechar.
2. **Mapa das cidades:** fazer, "como no instagram": ranking de cidades com barra de proporção, mais o mapa. Entra na 4B.
3. **Framer Motion:** pode usar a biblioteca.
4. **Supabase Storage:** pode. Na 4C. A chave quem cola no Render é ele.
5. **Estilos:** "vamos ver o que vai funcionar". Faço os três como prévia e ele escolhe quais ficam.
6. **Ordem:** 4A → 4B → 4C, cada uma com o seu "pode subir".
7. **O que fazer:** as três regras estão ok.

## 6. Resultado da 4B (02/12/2026)

- Links: bloco "De onde clicaram" com mapa dos estados em blocos e ranking de cidades com barra de proporção, na lista de links (todos somados) e na página de cada link. A API passou a mandar `locais`, `estados` e `semLocal` no funil por link e `estados` na análise do link.
- Kanban no estilo Attio: cartão baixo (nome e valor em cima, última mensagem numa linha, origem e tempo em letra pequena), ações por cima no hover, colunas sem borda com contagem e soma do valor no topo.
- Microinterações: número do Início contando, pulso na faixa de espera, aviso de venda com ícone em mola e anel verde, transições de interação em 200 ms.
- Lighthouse do Início (build de produção local, conta demo): celular 93 desempenho, 96 acessibilidade, 100 boas práticas (LCP 3,2 s, CLS 0,002); computador 94 / 96 / 100 (LCP 0,7 s, CLS 0,142). O CLS do computador vem da largura do menu lateral ao abrir a página, que já existia antes da 4B.

## 7. Resultado da 4C (02/12/2026)

- Imagens no Supabase Storage (`organizations/upload/armazenamento.service.ts`): com `SUPABASE_URL` e `SUPABASE_SERVICE_KEY` no Render, logos e fotos vão para um bucket privado `uploads`, criado na primeira gravação, e continuam servidas por `/uploads/:nome`. Sem as duas variáveis, a API sobe igual e avisa no log que as imagens se perdem a cada publicação.
- Migration `20261203100000_marca_do_cliente` (com `down.sql`, testada no banco local nos dois sentidos): `users.avatar_url`, `users.tema`, `organizations.estilo`.
- Foto de perfil em Ajustes → Seu perfil: corte quadrado do centro e WebP de 256 px no navegador; aparece redonda na lista da equipe. Rotas `POST/DELETE /conta/foto`.
- Tema salvo na conta (`PATCH /conta/tema`), vale em qualquer aparelho ao entrar.
- Estilos Tech, Editorial (preto e branco, títulos em Newsreader) e Quente (tons terrosos), só com variáveis de CSS (`lib/estilos.ts`), escolhidos em Ajustes → Marca com miniaturas.
- Entrada com a marca: convites abrem com logo, cor e estilo do cliente; `/login?marca=<id>` faz o mesmo, com o link para copiar em Ajustes → Marca (rota pública `GET /publico/marca/:id`). O PDF do relatório já herda cor e estilo da área logada.
- Texto da entrada: "Cada lead…" virou "Cada contato…".
