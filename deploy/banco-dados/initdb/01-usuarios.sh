#!/usr/bin/env bash
# Roda UMA vez, na primeira subida (volume vazio), pelo entrypoint da imagem do Postgres.
# Cria o banco mpe_dados e os usuários do serviço de dados. Depois disso não roda mais:
# para trocar uma senha, use "banco.sh psql" e ALTER ROLE.
#
#   mpe_admin    superusuário; só para administração e backup (nunca na aplicação)
#   mpe_pipeline dono do banco: ingestão, limpeza e migrações (DADOS_DATABASE_URL)
#   mpe_leitura  só leitura: análise, gráficos e KPIs (DADOS_DATABASE_URL_LEITURA)
set -euo pipefail

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v pipeline_senha="$(cat /run/secrets/pipeline_senha)" \
  -v leitura_senha="$(cat /run/secrets/leitura_senha)" <<'SQL'
CREATE ROLE mpe_pipeline LOGIN PASSWORD :'pipeline_senha';
CREATE ROLE mpe_leitura LOGIN PASSWORD :'leitura_senha';

-- O pipeline é dono do banco (e, pelo pg_database_owner, do schema public): as migrações
-- criam tudo como ele, e o REFRESH MATERIALIZED VIEW CONCURRENTLY exige ser o dono da view.
CREATE DATABASE mpe_dados OWNER mpe_pipeline;
REVOKE ALL ON DATABASE mpe_dados FROM PUBLIC;
GRANT CONNECT ON DATABASE mpe_dados TO mpe_leitura;

-- A leitura não escreve nem por engano, e uma consulta travada não segura o banco.
ALTER ROLE mpe_leitura SET default_transaction_read_only = on;
ALTER ROLE mpe_leitura SET statement_timeout = '60s';

\connect mpe_dados
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO mpe_leitura;
-- Tudo que as migrações criarem (tabelas e views) já nasce legível para a leitura.
ALTER DEFAULT PRIVILEGES FOR ROLE mpe_pipeline IN SCHEMA public GRANT SELECT ON TABLES TO mpe_leitura;
SQL
