# Banco do serviço de dados em Docker

Postgres 17 em Docker, **só para o serviço de dados** (FastAPI). O backend (Nest) continua no
Supabase. Tudo é feito pelo `banco.sh`; não rode `docker compose` direto.

```
servidor
├── atlas-dados (systemd, 127.0.0.1:8000) ──► mpe-dados-postgres (Docker, 127.0.0.1:5432, banco mpe_dados)
│                                                   ▲
│                                     mpe-dados-backup (Docker) — pg_dump todo dia às 03:00
└── $DEPLOY_PATH/banco-dados/   (fora do git e fora de deploy/, que o deploy apaga)
    ├── segredos/   admin_senha, pipeline_senha, leitura_senha
    ├── backups/    diario/, mensal/, ultimo_ok, ultimo_erro
    └── config.env  porta, horário e retenção
```

Os dados do Postgres ficam no volume Docker `mpe_dados_pg`. **Não rode `docker compose down -v`
nem `docker volume rm mpe_dados_pg`: isso apaga o banco.**

## Requisitos

- Docker Engine com o plugin `docker compose` 2.17 ou mais novo (`docker compose version`).
- O usuário do deploy no grupo `docker` (`sudo usermod -aG docker $USER` e entrar de novo).
- Se o servidor da squad for um container LXC/Proxmox, ele precisa de `nesting` ligado para rodar Docker.

## Primeira vez (no servidor)

```bash
cd $DEPLOY_PATH
bash deploy/banco-dados/banco.sh preparar   # gera as 3 senhas e o config.env (não sobrescreve)
bash deploy/banco-dados/banco.sh subir      # cria o banco mpe_dados e os usuários, sobe o backup
```

Em `$DEPLOY_PATH/.env.dados`, troque a URL do Supabase pelas do Docker (senhas em `banco-dados/segredos/`):

```
DADOS_DATABASE_URL=postgresql://mpe_pipeline:<pipeline_senha>@127.0.0.1:5432/mpe_dados
DADOS_DATABASE_URL_LEITURA=postgresql://mpe_leitura:<leitura_senha>@127.0.0.1:5432/mpe_dados
```

Depois rode o deploy de novo (ou as migrações e `sudo systemctl restart atlas-dados`). As migrações
criam todas as tabelas e views no banco novo. Os dados vêm de novo da ingestão (SIM/TCE-CE + OpenCNPJ).

A partir daí, todo deploy roda `banco.sh subir` antes das migrações. Se o `compose.yaml` não mudou,
nada é reiniciado. Sem `banco-dados/segredos/`, o deploy pula esse passo e o serviço de dados continua
usando o banco que estiver no `.env.dados`.

## Usuários

| Usuário | Para quê | Onde |
|---|---|---|
| `mpe_admin` | superusuário: administração e backup | só no `banco.sh` e no container de backup |
| `mpe_pipeline` | dono do `mpe_dados`: ingestão, limpeza, migrações | `DADOS_DATABASE_URL` |
| `mpe_leitura` | só leitura (`read_only`, timeout de 60 s): análise, gráficos, KPIs | `DADOS_DATABASE_URL_LEITURA` |

Eles são criados por `initdb/01-usuarios.sh` **só na primeira subida** (volume vazio). Para trocar uma senha:
`banco.sh psql`, `ALTER ROLE mpe_pipeline PASSWORD '...';`, atualize o arquivo em `segredos/` e o `.env.dados`.

## Backup automático

O container `mpe-dados-backup` faz, todo dia às `BACKUP_HORA` (03:00, horário de Fortaleza):

1. `pg_dump` do `mpe_dados` em formato custom (comprimido) e `pg_dumpall --globals-only` (usuários);
2. confere o arquivo com `pg_restore --list` e grava o `.sha256`;
3. só então dá o nome final (um backup pela metade nunca parece bom);
4. guarda os diários por `BACKUP_DIAS` (14) e o primeiro de cada mês por `BACKUP_MESES` (6);
5. grava `backups/ultimo_ok`. Se falhar, grava `ultimo_erro`, mantém os anteriores e tenta de novo em 30 min (3 vezes).

Se o servidor estava desligado na hora, o backup roda assim que o container sobe. O container fica
`unhealthy` no `docker ps` (e no `banco.sh status`) se o último backup bom tiver mais de 26 horas.

```bash
bash deploy/banco-dados/banco.sh status    # containers, último backup, disco, tamanho do banco
bash deploy/banco-dados/banco.sh backup    # backup agora
bash deploy/banco-dados/banco.sh backups   # lista o que está guardado
```

### Cópia fora do servidor (obrigatório)

Backup no mesmo disco do banco não protege de disco queimado, servidor roubado ou `rm` errado.
Copie `banco-dados/backups/` para outro lugar uma vez por dia, depois das 03:00. Exemplo com
[rclone](https://rclone.org) (configure o remoto com `rclone config`), no `crontab -e` do usuário do deploy:

```
30 4 * * * rclone copy $DEPLOY_PATH/banco-dados/backups remoto:backups-mpe-dados --max-age 48h
```

Os arquivos têm permissão `600` e incluem os hashes das senhas: guarde a cópia num lugar privado.

## Restaurar

Teste a restauração de vez em quando (por exemplo, uma vez por mês). Backup que nunca foi restaurado não é garantia.

```bash
bash deploy/banco-dados/banco.sh restaurar                     # o mais recente, num banco de TESTE
bash deploy/banco-dados/banco.sh restaurar banco-dados/backups/diario/mpe_dados_2026-10-26_030000.dump
```

Isso cria `mpe_dados_restauro` e mostra a revisão do Alembic e as contagens de tabelas. **Produção não é tocada.**

Para voltar a produção a um backup:

```bash
bash deploy/banco-dados/banco.sh restaurar <arquivo.dump> --producao
```

Ele pede confirmação, faz um backup do estado atual, restaura num banco à parte, para o `atlas-dados`,
troca os nomes e sobe o serviço de novo. O banco anterior **não é apagado**: fica como `mpe_dados_antes_<data>`
até você conferir e dar `DROP DATABASE`.

### Servidor novo (perdeu tudo)

1. Copie a pasta `banco-dados/` de volta, ou ao menos um `.dump`, para `$DEPLOY_PATH/banco-dados/backups/diario/`.
2. `banco.sh preparar` (gera senhas novas se `segredos/` não veio junto) e `banco.sh subir`.
3. `banco.sh restaurar <arquivo.dump> --producao` e ajuste o `.env.dados` com as senhas de `segredos/`.

Mesmo sem backup nenhum, o banco pode ser refeito rodando as migrações e a ingestão de novo; o backup
evita dias de reingestão e guarda o que não vem da fonte (histórico do `controle_ingestao` e `relatorios_limpeza`).

## Outros comandos

```bash
bash deploy/banco-dados/banco.sh psql [usuario]   # psql no mpe_dados
bash deploy/banco-dados/banco.sh logs [backup]    # logs do postgres (padrão) ou do backup
bash deploy/banco-dados/banco.sh atualizar        # backup, baixa o 17.x mais novo e reinicia
bash deploy/banco-dados/banco.sh parar            # para os containers (os dados ficam no volume)
```

Trocar de versão principal (17 → 18) não é só mudar a imagem: faça um backup, suba a versão nova num
volume novo e restaure.

## Segurança

- A porta só escuta em `127.0.0.1`. Não troque por `5432:5432`: o Docker abre a porta por fora do `ufw`.
- As senhas não ficam no git nem em variáveis de ambiente do container (`docker inspect` não as mostra):
  vão como *secrets* de arquivo. A pasta `banco-dados/` é `700`.
- A aplicação nunca usa o `mpe_admin`. A leitura não consegue escrever.
- Imagem oficial `postgres:17-bookworm`, `no-new-privileges`, logs com limite de tamanho (não enchem o disco).
