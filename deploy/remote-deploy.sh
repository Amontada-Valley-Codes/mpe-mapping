#!/usr/bin/env bash
# Roda DENTRO do container da squad, como o usuário da squad, chamado pelo GitHub Actions
# logo depois de os arquivos serem extraídos. Faz o que não dá para fazer no CI:
# instalar dependências de produção, (re)instalar as units do systemd e o site do nginx,
# reiniciar os serviços e conferir se subiram. Pode rodar quantas vezes quiser.
set -euo pipefail

DIR="$(cd "$(dirname "$0")/.." && pwd)"
APP_USER="$(id -un)"
DOMINIO="atlas.amontadavalley.com.br"
SITE_NOME="atlas-app"
cd "$DIR"

echo "==> backend: dependências de produção"
(cd backend && npm ci --omit=dev --no-audit --no-fund)

echo "==> dados: virtualenv e dependências (sem sudo, sem --break-system-packages)"
[ -d dados/.venv ] || python3 -m venv dados/.venv
dados/.venv/bin/python -m pip install --quiet -r dados/requirements.txt

echo "==> variáveis de ambiente: um arquivo por serviço (só no servidor, fora do git)"
# .env.backend -> Nest (JWT, cookies, CORS, banco...)   .env.dados -> FastAPI (só o banco e o cache)
# Antes existia um único $DIR/.env lido pelos dois serviços; ele é migrado uma vez e não é mais usado.
if [ ! -f .env.backend ] && [ -f .env ]; then
  cp -p .env .env.backend
  echo "migrado .env -> .env.backend (o .env antigo fica de backup e não é mais lido)"
fi
if [ ! -f .env.backend ]; then
  (umask 077; cat > .env.backend <<ENV
# Gerado pelo primeiro deploy. Preencha DATABASE_URL (e DIRECT_URL, se usar migrations) e rode o deploy de novo.
FRONTEND_ORIGINS=https://$DOMINIO
COOKIE_SAME_SITE=lax
JWT_ISSUER=atlas
JWT_AUDIENCE=atlas-web
JWT_SECRET=$(openssl rand -hex 32)
COOKIE_SECRET=$(openssl rand -hex 32)
# DATABASE_URL=postgresql://usuario:senha@host:5432/banco
ENV
  )
  echo "criado $DIR/.env.backend com segredos novos"
fi
# O dados lê DADOS_DATABASE_URL(_LEITURA), não DATABASE_URL (que é do backend). Um .env.dados antigo
# tem a chave sem prefixo: ela é renomeada aqui uma vez, sem mexer na URL.
if [ -f .env.dados ] && grep -qE '^DATABASE_URL(_LEITURA)?[[:space:]]*=' .env.dados; then
  sed -i -E 's/^(DATABASE_URL(_LEITURA)?)[[:space:]]*=[[:space:]]*/DADOS_\1=/' .env.dados
  echo "renomeado DATABASE_URL -> DADOS_DATABASE_URL em .env.dados"
fi
if ! grep -q '^DADOS_DATABASE_URL=.\+' .env.dados 2>/dev/null; then
  # O dados tem banco PRÓPRIO, diferente do backend. Na migração do .env único antigo (em que os dois
  # usavam a mesma URL) o arquivo começa com a URL do backend só para não parar o serviço; troque pela certa.
  (umask 077; grep -E '^DATABASE_URL=' .env.backend | sed 's/^/DADOS_/' > .env.dados || true)
  echo "AVISO: $DIR/.env.dados começou com a DATABASE_URL do BACKEND." >&2
  echo "       O serviço de dados usa outro banco: edite esse arquivo com a URL certa e rode" >&2
  echo "       'sudo systemctl restart atlas-dados' (o deploy seguinte roda as migrações nesse banco)." >&2
fi
chmod 600 .env.backend .env.dados
# As portas ficam fixas nas units (backend 3001, dados 8000, frontend 3000). Um PORT ou um
# MPE_MAPPING_API_URL perdido no arquivo faria o backend falar consigo mesmo, então saem daqui.
if grep -qE '^(PORT|MPE_MAPPING_API_URL)=' .env.backend; then
  sed -i -E '/^(PORT|MPE_MAPPING_API_URL)=/d' .env.backend
  echo "removidos PORT/MPE_MAPPING_API_URL de .env.backend (definidos na unit do systemd)"
fi
for par in .env.backend:DATABASE_URL .env.dados:DADOS_DATABASE_URL; do
  f="${par%%:*}"; chave="${par#*:}"
  if ! grep -q "^$chave=.\+" "$f"; then
    echo "ERRO: falta $chave em $DIR/$f." >&2
    exit 1
  fi
done

echo "==> banco do dados em Docker (só se já foi preparado com deploy/banco-dados/banco.sh preparar)"
# Sem a pasta banco-dados/segredos o dados continua no banco de fora (Supabase) e nada muda aqui.
# "up -d" é idempotente: só recria o container se o compose.yaml mudou.
if [ -f banco-dados/segredos/admin_senha ]; then
  bash deploy/banco-dados/banco.sh subir
else
  echo "não preparado; usando o DADOS_DATABASE_URL de .env.dados como está"
fi

echo "==> banco: migrações (Alembic; tabelas, colunas, índices e views)"
# Sem as migrações a API sobe sem as tabelas novas, então aqui o deploy para se falhar.
(cd dados && DADOS_ENV_FILE="$DIR/.env.dados" .venv/bin/python -m app.database.migrar upgrade head)

echo "==> systemd: instalando as units"
for s in frontend backend dados; do
  sed -e "s#__APP_DIR__#$DIR#g" -e "s#__APP_USER__#$APP_USER#g" "deploy/systemd/atlas-$s.service.template" \
    | sudo tee "/etc/systemd/system/atlas-$s.service" >/dev/null
done
sudo systemctl daemon-reload
sudo systemctl enable atlas-dados atlas-backend atlas-frontend >/dev/null 2>&1
sudo systemctl restart atlas-dados atlas-backend atlas-frontend

echo "==> nginx: site $SITE_NOME"
SITE="/etc/nginx/sites-available/$SITE_NOME"
LINK="/etc/nginx/sites-enabled/$SITE_NOME"
if ! sudo cmp -s deploy/nginx/atlas-app.conf "$SITE" || [ ! -L "$LINK" ]; then
  BAK="/etc/nginx/valley-backups/$(date +%Y%m%d%H%M%S)"
  sudo mkdir -p "$BAK"
  MOVIDOS=()
  # tira de sites-enabled os sites antigos DESTE domínio (guarda a cópia de segurança fora de sites-enabled)
  for f in $(sudo grep -l "server_name[[:space:]].*$DOMINIO" /etc/nginx/sites-enabled/* 2>/dev/null || true); do
    [ "$(basename "$f")" = "$SITE_NOME" ] && continue
    sudo cp -L "$f" "$BAK/$(basename "$f").conteudo"
    sudo mv "$f" "$BAK/$(basename "$f")"
    MOVIDOS+=("$(basename "$f")")
  done
  sudo install -o root -g root -m 0644 deploy/nginx/atlas-app.conf "$SITE"
  sudo ln -sfn "$SITE" "$LINK"
  if sudo nginx -t; then
    sudo systemctl reload nginx
    echo "nginx recarregado (backup do site anterior em $BAK)"
  else
    echo "ERRO: nginx -t falhou; voltando ao site anterior" >&2
    sudo rm -f "$LINK"
    for n in "${MOVIDOS[@]}"; do sudo mv "$BAK/$n" "/etc/nginx/sites-enabled/$n"; done
    sudo nginx -t && sudo systemctl reload nginx
    exit 1
  fi
else
  echo "site do nginx já está atualizado"
fi

echo "==> conferindo se subiu"
for i in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fsS http://127.0.0.1:3001/health >/dev/null; then break; fi
  echo "aguardando a api... ($i)"; sleep 3
done
echo -n "api direta:      "; curl -fsS http://127.0.0.1:3001/health; echo
echo -n "via nginx local: "; curl -fsS -H "Host: $DOMINIO" http://127.0.0.1/health; echo
echo -n "frontend:        "; curl -fsS -o /dev/null -w "%{http_code}\n" -H "Host: $DOMINIO" http://127.0.0.1/
sudo systemctl is-active atlas-dados atlas-backend atlas-frontend
