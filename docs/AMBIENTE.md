# Variáveis de ambiente

Cada serviço tem o **seu próprio** arquivo. Nada é compartilhado e não existe `.env` na raiz.
Só os `*.example` vão para o git (o `.gitignore` bloqueia o resto).

| Serviço | Porta | Local (dev) | Servidor (`$DEPLOY_PATH`) | Modelo |
|---|---|---|---|---|
| Frontend (Next) | 3000 | `frontend/.env.local` | gravado no build (`deploy.yml`) | `frontend/.env.example` |
| Backend (Nest) | 3001 | `backend/.env` | `.env.backend` | `backend/.env.example` |
| Dados (FastAPI) | 8000 | `dados/.env` | `.env.dados` | `dados/.env.example` |

## Quem fala com quem

```
navegador -> frontend (3000) -> backend (3001, /api/v1) -> dados (8000)
```

- O frontend usa `NEXT_PUBLIC_API_URL` e só conhece o **backend**.
- O backend usa `MPE_MAPPING_API_URL` para chegar ao **dados** (`http://127.0.0.1:8000`).
  Se este valor apontar para a porta 3001 o backend passa a chamar a si mesmo.
- As portas do servidor ficam fixas nas units do systemd. `PORT` e `MPE_MAPPING_API_URL` no arquivo do
  servidor são removidos pelo `remote-deploy.sh`.

## Banco

O backend e o serviço de dados usam **bancos diferentes**. Não copie a URL de um para o outro.

- `backend`: Supabase. `DATABASE_URL` (pooler, 6543, `?pgbouncer=true`) e `DIRECT_URL` (5432, migrations).
- `dados`: Postgres em Docker no próprio servidor (`deploy/banco-dados`, com backup automático diário)
  ou, até ele ser preparado, o projeto Supabase do `dados`. `DADOS_DATABASE_URL` (escrita) e
  `DADOS_DATABASE_URL_LEITURA` (só leitura, opcional). O `?pgbouncer=true` é ignorado pelo `db.py`.
  Ver `deploy/banco-dados/README.md`.
- As chaves têm nomes diferentes de propósito: o `dados` **não** lê `DATABASE_URL`. Assim um `DATABASE_URL`
  do backend, ou um exportado no terminal (`export DATABASE_URL=...`), nunca passa por cima do banco do `dados`.
  O deploy renomeia uma vez o `DATABASE_URL` de um `.env.dados` antigo para `DADOS_DATABASE_URL`.
- O `dados` só lê `dados/.env` (ou o arquivo de `DADOS_ENV_FILE`). Ele **não** procura `.env` em pastas acima.
- As tabelas e views do `dados` vêm das migrações (`python -m app.database.migrar`), rodadas a cada deploy.

## Servidor

O `deploy/remote-deploy.sh` migra o antigo `$DEPLOY_PATH/.env` (lido pelos dois serviços) para
`.env.backend` e cria `.env.dados`, que **começa com a URL do backend só para o serviço não parar**: o deploy
avisa, e você deve trocar pela URL do banco do `dados`. O `.env` antigo fica de backup e deixa de ser lido.
Para mudar uma variável: edite o arquivo do serviço e rode `sudo systemctl restart atlas-backend` (ou `atlas-dados`).

O banco do `dados` em Docker guarda senhas e backups em `$DEPLOY_PATH/banco-dados/` (fora do git e fora de
`deploy/`, que o deploy apaga). Se essa pasta existe, o deploy roda `deploy/banco-dados/banco.sh subir`
antes das migrações.
