"""
Migrações do banco (Alembic) sem precisar de alembic.ini.

O deploy copia só dados/app, por isso as migrações ficam em
app/database/migracoes e são chamadas por este módulo:

    cd dados && .venv/bin/python -m app.database.migrar              # upgrade head
    cd dados && .venv/bin/python -m app.database.migrar current
    cd dados && .venv/bin/python -m app.database.migrar downgrade -1
    cd dados && .venv/bin/python -m app.database.migrar revision -m "descrição" --autogenerate
"""
import argparse
from pathlib import Path

from alembic import command
from alembic.config import Config

PASTA_MIGRACOES = Path(__file__).resolve().parent / "migracoes"


def configuracao(conexao=None) -> Config:
    config = Config()
    config.set_main_option("script_location", str(PASTA_MIGRACOES))
    if conexao is not None:
        config.attributes["connection"] = conexao
    return config


def atualizar_banco(revisao: str = "head", conexao=None) -> None:
    command.upgrade(configuracao(conexao), revisao)


def main() -> None:
    parser = argparse.ArgumentParser(description="Migrações do banco do serviço de dados")
    sub = parser.add_subparsers(dest="comando")
    up = sub.add_parser("upgrade")
    up.add_argument("revisao", nargs="?", default="head")
    down = sub.add_parser("downgrade")
    down.add_argument("revisao")
    sub.add_parser("current")
    sub.add_parser("history")
    stamp = sub.add_parser("stamp")
    stamp.add_argument("revisao")
    rev = sub.add_parser("revision")
    rev.add_argument("-m", "--message", required=True)
    rev.add_argument("--autogenerate", action="store_true")
    args = parser.parse_args()

    config = configuracao()
    comando = args.comando or "upgrade"
    if comando == "upgrade":
        command.upgrade(config, getattr(args, "revisao", "head"))
    elif comando == "downgrade":
        command.downgrade(config, args.revisao)
    elif comando == "current":
        command.current(config, verbose=True)
    elif comando == "history":
        command.history(config)
    elif comando == "stamp":
        command.stamp(config, args.revisao)
    elif comando == "revision":
        command.revision(config, message=args.message, autogenerate=args.autogenerate)


if __name__ == "__main__":
    main()
