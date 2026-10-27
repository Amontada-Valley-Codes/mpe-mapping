-- Usuários do serviço de dados: escrita só para o pipeline, leitura para a API.
-- Rode uma vez, como administrador do banco, trocando as senhas:
--   psql "$DATABASE_URL_ADMIN" -f dados/app/database/sql/permissoes.sql
-- Depois: DADOS_DATABASE_URL = mpe_pipeline (ingestão/limpeza/migrações) e
--         DADOS_DATABASE_URL_LEITURA = mpe_leitura (análise, gráficos e KPIs).

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mpe_pipeline') THEN
        CREATE ROLE mpe_pipeline LOGIN PASSWORD 'troque-esta-senha';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mpe_leitura') THEN
        CREATE ROLE mpe_leitura LOGIN PASSWORD 'troque-esta-senha';
    END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO mpe_leitura;
GRANT USAGE, CREATE ON SCHEMA public TO mpe_pipeline;

-- Pipeline: lê e escreve em tudo (e é dono das views materializadas, para o REFRESH).
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO mpe_pipeline;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO mpe_pipeline;

-- API: somente leitura.
GRANT SELECT ON ALL TABLES IN SCHEMA public TO mpe_leitura;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public FROM mpe_leitura;

-- Tabelas e views criadas depois pelas migrações (rodadas como mpe_pipeline).
ALTER DEFAULT PRIVILEGES FOR ROLE mpe_pipeline IN SCHEMA public GRANT SELECT ON TABLES TO mpe_leitura;
