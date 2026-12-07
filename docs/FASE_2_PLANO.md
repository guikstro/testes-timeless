# Fase 2: navegação, de 13 abas para 5 áreas

Plano escrito em 02/12/2026, na branch `fase-2-navegacao` (criada a partir de
`deploy-gratuito` em `ac0aeec`, que já tem a Fase 1 e está em produção).
**Nada aqui será executado antes do "ok" do Guilherme.** As perguntas estão na
seção 6.

---

## 1. Como está hoje

| Onde | O que existe |
|---|---|
| `apps/web/src/lib/secoes.ts` | 4 seções do cliente: Visão geral (Resumo, Meu painel, Relatório\*), Contatos (Funil, Conversas, Vendas), Origens (Links, Instagram, Campanhas, Verba), Configurações (Integrações, Conta e equipe). \*Relatório só para a equipe dentro do cliente. |
| `app-nav.tsx` | Trilho lateral recolhido. Para a equipe Timeless: Início, Clientes, Relatórios, Saúde, Equipe. |
| `lib/areas.ts` | Permissões por área (chaves iguais às da API). `/vendas` usa a permissão de `/leads`; `/instagram`, a de `/campanhas`. |
| `lib/foco.ts` | Cliente de "Loja física" não vê as telas de lead. |
| `settings/page.tsx` | Abas por `?aba=`: Operação, Negócio, Equipe, Aparência, Segurança, Auditoria. |
| `notifications/page.tsx` | Tela solta, fora das seções. |
| `inicio/page.tsx` | Início da equipe (`/admin/painel`): clientes com conexões, leads em 7 dias e alertas. É a base da visão multi-cliente. |
| `dashboard/meu-painel/painel-arrastavel.tsx` | Blocos arrastáveis, salvos por usuário em `/painel`. É a base do "Personalizar". |
| `leads/[id]/page.tsx` | O contato em página inteira (485 linhas): conversa, linha do tempo, vendas. Vai virar o painel lateral. |
| `next.config.ts` | Nenhum redirect hoje. |

## 2. Como fica

| Área | Rota nova | O que entra | Rotas antigas que redirecionam |
|---|---|---|---|
| **Início** | `/dashboard` | Resumo e Meu painel numa tela só, em blocos. Layout padrão pronto; "Personalizar" liga o modo de arrastar, remover e salvar. Presença local e Relatório viram blocos/atalhos. Botão "Gerar relatório". | `/dashboard/meu-painel` → `/dashboard?personalizar=1` |
| **Vendas** | `/vendas` | Visões por `?visao=`: Kanban (padrão), Lista, Conversas, Vendas confirmadas, A confirmar. Clicar num card abre o contato num painel lateral (`?contato=<id>`), com a conversa. | `/leads` → `/vendas`; `/conversas` → `/vendas?visao=conversas`; `/leads/:id` → `/vendas?contato=:id` |
| **Anúncios** | `/anuncios` | Campanhas e Verba numa tela: investimento, saldo, dias restantes e resultado por campanha. Sub-seção "Links". | `/campanhas`, `/verba` → `/anuncios`; `/links` → `/anuncios/links`; `/links/:id` → `/anuncios/links/:id` |
| **Conteúdo** | `/conteudo` | Instagram. Fora do menu enquanto a Meta não estiver em uso. | `/instagram` → `/conteudo` |
| **Ajustes** | `/ajustes?aba=` | Conexões, Marca, Negócio, Equipe, Notificações, Segurança, Auditoria. "Aparência" vira "Marca" (o conteúdo novo da Marca é da Fase 4). "Operação" entra em Negócio. | `/integrations` → `/ajustes?aba=conexoes`; `/integrations/:x` → `/ajustes/conexoes/:x`; `/settings` → `/ajustes`; `/notifications` → `/ajustes?aba=notificacoes` |

- **Relatório** continua em `/relatorio`, aberto pelo bloco do Início e pelo botão "Gerar relatório".
- Os redirects ficam em `next.config.ts` (`permanent: false` no começo, para poder voltar atrás sem cache de navegador). O Next mantém a query, então `?periodo`, `?de&ate` e o cookie do período global continuam valendo entre as áreas.
- **Permissões:** as chaves da API não mudam (sem migration). `podeVer` passa a traduzir as rotas novas: `/vendas` → leads, `/anuncios` → campanhas ou verba, `/anuncios/links` → links, `/conteudo` → campanhas, `/ajustes` → sempre (a própria senha). Cada visão e aba some para quem não tem a permissão dela.
- **Foco "Loja física":** a área Vendas e a sub-seção Links somem, como hoje.

### Para a equipe Timeless

- **Seletor de clientes no topo**, dentro do modo "Dentro do cliente": uma lista com busca (os clientes de `/admin/organizations` que a pessoa atende). Trocar = encerrar a visita e entrar no outro cliente, na mesma área e no mesmo período. O banner "Encerrar visita" fica como está.
- **Visão multi-cliente** no Início da equipe (`/inicio`), que já lista os clientes. Ganha, por cliente: conexões ok, gente esperando resposta (mais de 30 minutos), custo por conversa no período e variação contra a semana anterior. Os números vêm da camada única de métricas (`apps/api/src/metricas/`), num endpoint novo `GET /admin/painel` estendido, sem conta nova fora dela.

## 3. Ordem de execução (commits pequenos)

1. `secoes.ts`, `areas.ts` e `foco.ts` com as 5 áreas, e os testes de unidade de permissão e de aba ativa.
2. Redirects em `next.config.ts`, com um teste que confere cada rota antiga.
3. **Ajustes:** `/ajustes` com as 7 abas, Conexões e Notificações levadas para dentro.
4. **Anúncios:** `/anuncios` juntando Campanhas e Verba; `/anuncios/links` e o detalhe do link.
5. **Conteúdo:** `/conteudo` com o Instagram.
6. **Vendas:** `/vendas` com as 5 visões; o painel lateral do contato reaproveitando as partes de `leads/[id]`; a página inteira do contato continua existindo para link direto e telefone.
7. **Início:** Resumo e Meu painel fundidos; "Personalizar"; blocos de Presença local e Relatório; botão "Gerar relatório". Quem já arrumou o Meu painel mantém o layout salvo.
8. **Equipe:** seletor de clientes e a visão multi-cliente com os 4 números novos (com teste de unidade dos números: zero, sem origem, período vazio, troca de período).
9. Menu (`app-nav.tsx`): 5 itens para o cliente; os da equipe continuam.
10. Verificação: build, lint, unitários e e2e da API e da web; telas no navegador com os dados de demonstração; prints de antes (`deploy-gratuito`) e depois.

**Sem migration nesta fase**, salvo se a resposta da pergunta 5 pedir. Sem mudança de texto além dos rótulos do menu (o resto é Fase 3) e sem mudança visual além do necessário (Fase 4).

## 4. Riscos e cuidados

- Links salvos e favoritos dos clientes: cobertos pelos redirects, testados um a um.
- Links já enviados em notificações e e-mails (por exemplo `/leads/<id>`): o redirect leva ao painel lateral.
- O e2e da web e os testes que citam rotas antigas serão atualizados no mesmo commit da rota.
- O Render não republica (só muda `apps/web`), a não ser no passo 8, que toca a API.

## 5. Como confiro no fim

- Cada rota antiga abre a nova, com o período preservado.
- Pessoa com permissão parcial (só Leads, só Campanhas) vê só o que pode.
- Cliente "Loja física" não vê Vendas nem Links.
- Instagram some sem Meta.
- A equipe troca de cliente pelo seletor sem perder a área.
- Os números do Início continuam batendo com o teste de aceite da Fase 1 (`mesmos-numeros.e2e-spec.ts`).

## 6. Perguntas para o Guilherme

1. **Painel lateral do contato:** abre por cima do kanban (gaveta, o kanban fica atrás escurecido) ou divide a tela (kanban encolhe à esquerda, conversa à direita)? Sugestão: dividir no computador e por cima no celular.
2. **Visão multi-cliente:** no Início da equipe dentro do painel (`/inicio`, que já existe), ou no admin separado? Sugestão: no `/inicio`.
3. **Rotas novas** (`/anuncios`, `/conteudo`, `/ajustes`), com as antigas redirecionando? Ou manter as rotas antigas e mudar só o menu? Sugestão: rotas novas.
4. **Relatório para o cliente:** hoje só a equipe vê. O botão "Gerar relatório" aparece também para o cliente, ou continua só para a equipe?
5. **Início fundido:** o layout padrão é o Resumo de hoje (com a hero antiga) em blocos? E quem já personalizou o Meu painel continua com o layout salvo?
6. **Conteúdo sem Meta:** a área some do menu inteira (como o Instagram hoje) ou aparece com um aviso "Conecte a Meta"? Sugestão: some.

---

## 7. Decisões e execução (02/12/2026)

O Guilherme respondeu "pode seguir": valeram as sugestões das perguntas 1, 2, 3, 5 e 6. Na 4, sem sugestão, ficou como estava: o Relatório continua só para a equipe.

O que mudou em relação ao plano:

- **Cada visão tem endereço próprio**, em vez de `?visao=`: `/vendas`, `/vendas/lista`, `/vendas/conversas`, `/vendas/confirmadas`, `/vendas/a-confirmar`, `/vendas/contato/<id>`; `/anuncios`, `/anuncios/verba`, `/anuncios/links`; `/ajustes`, `/ajustes/conexoes`, `/ajustes/notificacoes`. É como as abas já funcionavam, e a permissão de cada uma fica separada.
- `/leads/<id>` leva a `/vendas/contato/<id>` (página inteira).
- **Ajustes** tem 3 abas (Conexões, Negócio e equipe, Notificações). Dentro de "Negócio e equipe" continuam as pílulas Operação, Negócio, Equipe, Marca, Segurança e Auditoria.
- **Anúncios:** a tela principal junta o saldo das contas, a verba do mês e as campanhas. O extrato completo da verba é a aba "Extrato da verba".
- **Início:** o layout padrão é o Resumo de hoje, com a hero antiga. "Personalizar" (`/dashboard?personalizar=1`) abre o editor de blocos do antigo Meu painel. Quem já personalizou vê os seus blocos antes do Resumo. "Gerar relatório" só aparece para a equipe dentro do cliente.
- **Visão multi-cliente** (`/inicio`): conversas em 7 dias com a variação contra os 7 anteriores, quem espera resposta há mais de 30 minutos e o custo por conversa, tudo pela camada única de métricas (`apps/api/src/admin/numeros-da-semana.ts`, com testes).
- Redirects temporários (307), gerados de `apps/web/src/lib/rotas.ts`, com teste para cada rota antiga.

### Pendências, resolvidas depois

1. **Seletor de clientes dentro do cliente** (feito em 07/12/2026, sem mudar a regra da API). Durante a visita, a barra lateral mostra "Trocar de cliente". O painel usa a sessão da Timeless guardada ao entrar (`admin_refresh_token`) para listar os clientes do escopo (`/api/auth/clientes-da-visita`) e entrar no escolhido (`/api/auth/trocar-cliente`). Só depois de a entrada dar certo ele revoga a sessão do cliente anterior. A API continua recusando a administração a uma sessão de visita. A Auditoria registra `IMPERSONATION_STARTED` no novo cliente e `IMPERSONATION_ENDED` no anterior, e a nova visita tem os mesmos 30 minutos.
2. **Painel lateral da conversa no Kanban:** feito na Fase 6 (gaveta da conversa no Kanban).

### Observação, sem mudança

No Personalizar, em novembro, o bloco "Clientes" mostrou 1, e o Resumo mostrou 28. O bloco usa `/analytics/overview` com a regra antiga de cliente. É anterior a esta fase e entra na lista de casos conhecidos de `docs/metricas.md`.
