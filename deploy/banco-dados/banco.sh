#!/usr/bin/env bash
# Administração do banco do serviço de dados em Docker (ver README.md ao lado).
#
#   banco.sh preparar             cria senhas e a pasta de estado (uma vez; não sobrescreve nada)
#   banco.sh subir                sobe banco + backup e espera ficar saudável
#   banco.sh status               containers, último backup e espaço em disco
#   banco.sh backup               faz um backup agora
#   banco.sh backups              lista os backups guardados
#   banco.sh restaurar [ARQ]      restaura ARQ (padrão: o mais recente) num banco de TESTE, mpe_dados_restauro
#   banco.sh restaurar ARQ --producao   troca o mpe_dados pelo backup (o atual fica guardado, renomeado)
#   banco.sh psql [usuario]       abre o psql no mpe_dados (padrão: mpe_admin)
#   banco.sh logs [servico]       logs do postgres ou do backup
#   banco.sh atualizar            backup, baixa a versão 17.x mais nova e reinicia
#   banco.sh parar                para os containers (os dados ficam no volume)
#
# Estado fora do git e fora de deploy/ (o deploy apaga deploy/ a cada execução):
#   <raiz>/banco-dados/segredos/   senhas (admin, pipeline, leitura)
#   <raiz>/banco-dados/backups/    backups (diario/, mensal/, ultimo_ok)
#   <raiz>/banco-dados/config.env  porta, horário e retenção do backup
set -euo pipefail

AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(cd "$AQUI/../.." && pwd)"
ESTADO="$RAIZ/banco-dados"
SEGREDOS="$ESTADO/segredos"
CONFIG="$ESTADO/config.env"

dc() { docker compose -f "$AQUI/compose.yaml" --env-file "$CONFIG" "$@"; }
psql_admin() { dc exec -T postgres psql -v ON_ERROR_STOP=1 -U mpe_admin -d "${1:-mpe_admin}" "${@:2}"; }
erro() { echo "ERRO: $*" >&2; exit 1; }

pasta_backups() {
  local dir
  dir="$(grep -E '^BACKUP_DIR=' "$CONFIG" 2>/dev/null | tail -n1 | cut -d= -f2-)"
  [ -n "$dir" ] || dir="$ESTADO/backups"
  # Caminho relativo no config.env é relativo ao compose.yaml, como o Docker entende.
  case "$dir" in /*) ;; *) dir="$AQUI/$dir" ;; esac
  echo "$dir"
}

exigir_preparado() {
  [ -f "$CONFIG" ] && [ -f "$SEGREDOS/admin_senha" ] || erro "rode antes: $0 preparar"
  command -v docker >/dev/null || erro "Docker não está instalado neste servidor."
}

preparar() {
  command -v openssl >/dev/null || erro "openssl não encontrado."
  mkdir -p "$SEGREDOS" "$ESTADO/backups"
  # A pasta fecha o acesso para outros usuários do servidor. Os arquivos ficam legíveis (644)
  # porque o Docker os monta como estão e, dentro do container, o Postgres roda com outro uid.
  chmod 700 "$ESTADO" "$SEGREDOS"
  local nome criados=0
  for nome in admin_senha pipeline_senha leitura_senha; do
    if [ ! -s "$SEGREDOS/$nome" ]; then
      (umask 022; openssl rand -hex 24 > "$SEGREDOS/$nome")
      criados=1
    fi
    chmod 644 "$SEGREDOS/$nome"
  done
  if [ ! -f "$CONFIG" ]; then
    (umask 077; cat > "$CONFIG" <<CONF
# Configuração do banco do serviço de dados em Docker (lido pelo banco.sh / docker compose).
BANCO_PORTA=5432
BANCO_SHARED_BUFFERS=512MB
# Dono dos arquivos de backup (o usuário que roda o deploy).
BACKUP_UID=$(id -u)
BACKUP_GID=$(id -g)
BACKUP_HORA=03:00
BACKUP_DIAS=14
BACKUP_MESES=6
# BACKUP_DIR=/outro/disco/backups-mpe-dados
CONF
    )
  fi
  [ "$criados" -eq 1 ] && echo "senhas novas em $SEGREDOS (as que já existiam não foram trocadas)"
  cat <<MSG

Pronto. Próximos passos:
  1) $0 subir
  2) No .env do dados (local: dados/.env; no servidor: \$DEPLOY_PATH/.env.dados):
       DADOS_DATABASE_URL=postgresql://mpe_pipeline:\$(cat $SEGREDOS/pipeline_senha)@127.0.0.1:$(porta)/mpe_dados
       DADOS_DATABASE_URL_LEITURA=postgresql://mpe_leitura:\$(cat $SEGREDOS/leitura_senha)@127.0.0.1:$(porta)/mpe_dados
     (troque o \$(cat ...) pelo conteúdo do arquivo)
  3) Migrações: cd dados && DADOS_ENV_FILE=\$DEPLOY_PATH/.env.dados .venv/bin/python -m app.database.migrar
  4) Copie a pasta $ESTADO/backups para fora do servidor (ver README.md).
MSG
}

porta() { grep -E '^BANCO_PORTA=' "$CONFIG" 2>/dev/null | tail -n1 | cut -d= -f2- || true; }

subir() {
  exigir_preparado
  mkdir -p "$(pasta_backups)"
  dc up -d --wait
  dc ps
}

status() {
  exigir_preparado
  local dir
  dir="$(pasta_backups)"
  dc ps
  echo
  echo "último backup bom: $(cat "$dir/ultimo_ok" 2>/dev/null || echo 'nenhum')"
  [ -f "$dir/ultimo_erro" ] && echo "ÚLTIMA FALHA:      $(cat "$dir/ultimo_erro")  (veja: $0 logs backup)"
  echo
  df -h "$dir" | tail -n1 | awk '{print "disco dos backups: " $4 " livres de " $2 " (" $5 " usado)"}'
  echo "tamanho do banco:  $(psql_admin mpe_admin -Atc "SELECT pg_size_pretty(pg_database_size('mpe_dados'))" 2>/dev/null || echo '?')"
}

listar_backups() {
  local dir
  dir="$(pasta_backups)"
  for sub in diario mensal; do
    echo "== $sub"
    ls -lh "$dir/$sub"/*.dump 2>/dev/null | awk '{print "  " $5 "\t" $NF}' || echo "  (vazio)"
  done
}

mais_recente() {
  ls -1t "$(pasta_backups)"/diario/*.dump 2>/dev/null | head -n1
}

conferir_sha() {
  local arquivo="$1" sha
  sha="${arquivo%.dump}.sha256"
  if [ -f "$sha" ]; then
    (cd "$(dirname "$sha")" && sha256sum --check --ignore-missing --quiet "$(basename "$sha")") \
      || erro "o sha256 de $arquivo não confere: arquivo corrompido. Use outro backup."
    echo "sha256 ok"
  else
    echo "AVISO: sem .sha256 ao lado do arquivo; conferindo só se ele abre." >&2
  fi
}

restaurar() {
  exigir_preparado
  local arquivo="" producao=0 alvo carimbo parado=0
  for a in "$@"; do
    case "$a" in
      --producao) producao=1 ;;
      *) arquivo="$a" ;;
    esac
  done
  [ -n "$arquivo" ] || arquivo="$(mais_recente)"
  [ -n "$arquivo" ] && [ -f "$arquivo" ] || erro "backup não encontrado: ${arquivo:-nenhum em $(pasta_backups)/diario}"
  arquivo="$(cd "$(dirname "$arquivo")" && pwd)/$(basename "$arquivo")"
  echo "backup: $arquivo"
  conferir_sha "$arquivo"

  if [ "$producao" -eq 1 ]; then
    alvo="mpe_dados_novo"
    echo
    echo "ATENÇÃO: o banco mpe_dados será TROCADO por este backup."
    echo "O banco atual não é apagado: fica renomeado como mpe_dados_antes_<data>."
    read -r -p "Digite RESTAURAR para continuar: " resposta
    [ "$resposta" = "RESTAURAR" ] || erro "cancelado."
    echo "==> backup do estado atual antes de trocar"
    dc exec -T backup bash /scripts/backup.sh --agora
  else
    alvo="mpe_dados_restauro"
  fi

  echo "==> restaurando em $alvo"
  psql_admin mpe_admin -c "DROP DATABASE IF EXISTS $alvo WITH (FORCE)" -c "CREATE DATABASE $alvo OWNER mpe_pipeline"
  # Sem --no-owner: as tabelas e views voltam com dono mpe_pipeline (o REFRESH das views precisa disso).
  dc exec -T postgres pg_restore -U mpe_admin -d "$alvo" --exit-on-error --jobs=1 < "$arquivo"
  psql_admin mpe_admin -c "REVOKE ALL ON DATABASE $alvo FROM PUBLIC" -c "GRANT CONNECT ON DATABASE $alvo TO mpe_leitura"

  echo "==> conferência ($alvo)"
  psql_admin "$alvo" -c "
    SELECT 'revisão alembic' AS item, (SELECT version_num FROM alembic_version LIMIT 1) AS valor
    UNION ALL SELECT 'meses no controle_ingestao', count(*)::text FROM controle_ingestao
    UNION ALL SELECT 'empresas', count(*)::text FROM empresas
    UNION ALL SELECT 'empenhos', count(*)::text FROM empenhos
    UNION ALL SELECT 'pagamentos', count(*)::text FROM pagamentos;" \
    || echo "AVISO: não consegui contar as tabelas (backup de antes das migrações novas?)" >&2

  if [ "$producao" -eq 0 ]; then
    echo
    echo "Restaurado em mpe_dados_restauro (teste). Produção não foi tocada."
    echo "Para apagar o teste: $0 psql  e  DROP DATABASE mpe_dados_restauro;"
    return
  fi

  carimbo="$(date +%Y%m%d_%H%M%S)"
  if systemctl is-active --quiet atlas-dados 2>/dev/null; then
    echo "==> parando atlas-dados durante a troca"
    sudo systemctl stop atlas-dados
    parado=1
  fi
  psql_admin mpe_admin \
    -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'mpe_dados' AND pid <> pg_backend_pid()" \
    -c "ALTER DATABASE mpe_dados RENAME TO mpe_dados_antes_$carimbo" \
    -c "ALTER DATABASE mpe_dados_novo RENAME TO mpe_dados"
  [ "$parado" -eq 1 ] && sudo systemctl start atlas-dados
  echo
  echo "Produção restaurada. O banco anterior está em mpe_dados_antes_$carimbo."
  echo "Quando tiver conferido, apague: $0 psql  e  DROP DATABASE mpe_dados_antes_$carimbo;"
}

case "${1:-}" in
  preparar) preparar ;;
  subir) subir ;;
  status) status ;;
  backup) exigir_preparado; dc exec -T backup bash /scripts/backup.sh --agora ;;
  backups) listar_backups ;;
  restaurar) shift; restaurar "$@" ;;
  psql) exigir_preparado; dc exec postgres psql -U "${2:-mpe_admin}" -d mpe_dados ;;
  logs) exigir_preparado; dc logs --tail=200 "${2:-postgres}" ;;
  atualizar)
    exigir_preparado
    dc exec -T backup bash /scripts/backup.sh --agora
    dc pull
    dc up -d --wait
    ;;
  parar) exigir_preparado; dc stop ;;
  *) sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac
