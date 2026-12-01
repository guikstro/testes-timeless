-- Fecha a API pública do Supabase (PostgREST) sobre as tabelas da plataforma.
--
-- A API do sistema fala com o banco pelo Prisma, como o próprio usuário que
-- roda esta migração. Ninguém deve ler ou escrever pelas funções "anon" e
-- "authenticated" que o Supabase expõe com a chave pública do projeto. O
-- Supabase avisou (rls_disabled_in_public) que, sem RLS, quem tivesse o
-- endereço do projeto podia ler, editar e apagar as tabelas.
--
-- 1. RLS ligado em toda tabela do schema public.
-- 2. Se a tabela não for do usuário da plataforma (e o dono passaria pelo RLS
--    de qualquer jeito), uma política libera só ele: a API segue igual.
-- 3. anon e authenticated perdem todo acesso, agora e nas tabelas futuras.

DO $$
DECLARE
  tabela record;
BEGIN
  FOR tabela IN
    SELECT c.relname AS nome, pg_get_userbyid(c.relowner) AS dono
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
  LOOP
    -- Ligar RLS exige ser dono. Sem isso, avisa e segue: uma tabela de fora
    -- (de uma extensão, por exemplo) não pode impedir a API de subir.
    IF NOT pg_has_role(current_user, tabela.dono, 'MEMBER') THEN
      RAISE NOTICE 'RLS não ligado em public.% (dono: %)', tabela.nome, tabela.dono;
      CONTINUE;
    END IF;

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tabela.nome);

    IF tabela.dono <> current_user AND NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = tabela.nome AND policyname = 'plataforma_acesso_total'
    ) THEN
      EXECUTE format(
        'CREATE POLICY plataforma_acesso_total ON public.%I FOR ALL TO %I USING (true) WITH CHECK (true)',
        tabela.nome, current_user
      );
    END IF;
  END LOOP;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM authenticated';
  END IF;
END
$$;
