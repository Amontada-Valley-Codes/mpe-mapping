#!/usr/bin/env bash
# Backup do banco do serviço de dados. Roda no container "backup" do compose.yaml:
#
#   bash backup.sh           fica rodando: um backup por dia em BACKUP_HORA (e um logo ao subir,
#                            se o último bom tiver mais de 24 horas, ex.: servidor desligado às 3h)
#   bash backup.sh --agora   faz um backup e sai (é o que "banco.sh backup" chama)
#
# Cada backup: pg_dump (formato custom, comprimido) + usuários (pg_dumpall --globals-only),
# conferido com pg_restore --list e com sha256, e só então renomeado para o nome final.
# Guarda BACKUP_DIAS diários e, no 1º backup de cada mês, uma cópia mensal por BACKUP_MESES meses.
# Também roda fora do Docker (testes): basta PGHOST/PGUSER/PGDATABASE/PGPASSWORD e BACKUP_DIR.
set -euo pipefail
umask 077

BACKUP_DIR="${BACKUP_DIR:-/backups}"
BACKUP_HORA="${BACKUP_HORA:-03:00}"
BACKUP_DIAS="${BACKUP_DIAS:-14}"
BACKUP_MESES="${BACKUP_MESES:-6}"
BANCO="${PGDATABASE:-mpe_dados}"

if [ -n "${BANCO_SENHA_ARQUIVO:-}" ]; then
  PGPASSWORD="$(cat "$BANCO_SENHA_ARQUIVO")"
  export PGPASSWORD
fi

log() { echo "$(date '+%F %T') backup: $*"; }

fazer_backup() {
  # tmp_dump/tmp_globais não são "local": o trap de EXIT precisa enxergá-los.
  local carimbo destino_dump destino_globais mes
  carimbo="$(date +%F_%H%M%S)"
  destino_dump="$BACKUP_DIR/diario/${BANCO}_${carimbo}.dump"
  destino_globais="$BACKUP_DIR/diario/${BANCO}_${carimbo}.globais.sql"
  tmp_dump="$destino_dump.parcial"
  tmp_globais="$destino_globais.parcial"
  mkdir -p "$BACKUP_DIR/diario" "$BACKUP_DIR/mensal"

  # Arquivo pela metade nunca fica com nome de backup bom (roda em processo próprio, ver abaixo).
  trap 'rm -f "$tmp_dump" "$tmp_globais"' EXIT

  log "iniciando ($BANCO em ${PGHOST:-local})"
  pg_dump --format=custom --compress=6 --file="$tmp_dump" "$BANCO"
  pg_dumpall --globals-only --file="$tmp_globais"

  # Confere se o arquivo abre (pega dump truncado ou corrompido) antes de aceitar.
  pg_restore --list "$tmp_dump" >/dev/null

  mv "$tmp_globais" "$destino_globais"
  mv "$tmp_dump" "$destino_dump"
  (cd "$BACKUP_DIR/diario" && sha256sum "$(basename "$destino_dump")" "$(basename "$destino_globais")" \
    > "${BANCO}_${carimbo}.sha256")

  # 1º backup do mês: cópia mensal (hard link, não ocupa espaço a mais enquanto o diário existir).
  mes="$(date +%Y-%m)"
  if ! ls "$BACKUP_DIR/mensal/${BANCO}_${mes}"-* >/dev/null 2>&1; then
    for f in "$destino_dump" "$destino_globais" "$BACKUP_DIR/diario/${BANCO}_${carimbo}.sha256"; do
      ln "$f" "$BACKUP_DIR/mensal/$(basename "$f")" 2>/dev/null || cp -p "$f" "$BACKUP_DIR/mensal/"
    done
    log "cópia mensal de $mes guardada"
  fi

  # Rotação: só apaga depois que o backup novo deu certo.
  find "$BACKUP_DIR/diario" -maxdepth 1 -name "${BANCO}_*" -mtime +"$BACKUP_DIAS" -delete
  find "$BACKUP_DIR/mensal" -maxdepth 1 -name "${BANCO}_*" -mtime +"$((BACKUP_MESES * 31))" -delete
  find "$BACKUP_DIR/diario" -maxdepth 1 -name '*.parcial' -mmin +360 -delete

  date '+%F %T' > "$BACKUP_DIR/ultimo_ok"
  rm -f "$BACKUP_DIR/ultimo_erro"
  log "ok: $(basename "$destino_dump") ($(du -h "$destino_dump" | cut -f1))"
}

backup_com_registro() {
  # Em outro processo: dentro de "if"/"&&"/"||" o bash ignora o set -e (até em subshell)
  # e um erro no meio do backup passaria batido.
  if bash "$0" --interno; then
    return 0
  fi
  date '+%F %T' > "$BACKUP_DIR/ultimo_erro"
  log "FALHOU (o backup anterior continua guardado; veja as linhas acima)"
  return 1
}

segundos_ate_proximo() {
  local agora alvo
  agora="$(date +%s)"
  alvo="$(date -d "today $BACKUP_HORA" +%s)"
  [ "$alvo" -gt "$agora" ] || alvo="$(date -d "tomorrow $BACKUP_HORA" +%s)"
  echo $((alvo - agora))
}

mkdir -p "$BACKUP_DIR"

if [ "${1:-}" = "--interno" ]; then
  fazer_backup
  exit 0
fi

if [ "${1:-}" = "--agora" ]; then
  backup_com_registro
  exit $?
fi

log "agendado todo dia às $BACKUP_HORA (diários: $BACKUP_DIAS dias, mensais: $BACKUP_MESES meses)"
if [ -z "$(find "$BACKUP_DIR/ultimo_ok" -mmin -1440 2>/dev/null)" ]; then
  log "último backup bom tem mais de 24 horas (ou não existe): fazendo um agora"
  backup_com_registro || true
fi

while true; do
  espera="$(segundos_ate_proximo)"
  log "próximo em $((espera / 3600))h$(((espera % 3600) / 60))min"
  sleep "$espera"
  # Se falhar, tenta de novo em 30 minutos, até 3 vezes.
  for tentativa in 1 2 3; do
    backup_com_registro && break
    [ "$tentativa" -lt 3 ] && sleep 1800
  done
done
