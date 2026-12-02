# Painel Timeless: instruções para o Claude Code

Antes de qualquer tarefa, leia `docs/reestruturacao/PASSAGEM.md`. Ele traz o
estado do trabalho, as regras, como rodar localmente e como publicar.

Resumo das regras:
- Plano por fase e OK do Guilherme antes de executar.
- Nada vai para o GitHub ou para a produção sem um "pode subir" explícito. Um push na `deploy-gratuito` publica na Vercel e no Render, e aplica migrations no banco de produção.
- Só o banco local. Migrations sempre com `down.sql`. Nunca `prisma migrate diff --shadow-database-url` nem `migrate reset` sem consentimento.
- Nada de chave no código: tudo no `.env`, com o `.env.example` atualizado.
- Integração com a Meta fora do escopo. Não desconectar o WhatsApp de nenhum cliente.
- Textos em português do Brasil, profissionais, sem emoji nem exclamação.
