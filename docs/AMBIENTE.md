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

- `backend`: `DATABASE_URL` (pooler, 6543, `?pgbouncer=true`) e `DIRECT_URL` (5432, migrations).
- `dados`: `DATABASE_URL`. O `?pgbouncer=true` é ignorado pelo `db.py`.
- O `dados` só lê `dados/.env` (ou o arquivo de `DADOS_ENV_FILE`). Ele **não** procura `.env` em pastas acima.
- Confira que `dados/.env` e `backend/.env` apontam para o banco que você quer: são arquivos separados e
  podem estar em projetos Supabase diferentes. No servidor os dois começam com a mesma URL.

## Servidor

O `deploy/remote-deploy.sh` migra o antigo `$DEPLOY_PATH/.env` (lido pelos dois serviços) para
`.env.backend` e cria `.env.dados` com a `DATABASE_URL`. O `.env` antigo fica de backup e deixa de ser lido.
Para mudar uma variável: edite o arquivo do serviço e rode `sudo systemctl restart atlas-backend` (ou `atlas-dados`).
