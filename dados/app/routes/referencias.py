"""Listas de referência (para montar filtros) e operação interna."""
import hashlib
import hmac
import json
import os

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import text

from app.database.db import engine
from app.database.referencias import ARQUIVO_MUNICIPIOS, NATUREZAS, PORTES
from app.utils.cache import limpar_cache_api

referencias_router = APIRouter()


class Natureza(BaseModel):
    elemento: str
    categoria: str


class Porte(BaseModel):
    porte: str
    classificacao_mpe: str


@referencias_router.get("/municipios", tags=["Referências"], summary="Municípios do Ceará",
                        description="Cadastro de municípios do TCE-CE (`elements`: `codigo_municipio` do TCE, `nome_municipio` e "
                                    "`codigo_municipio_ibge`). Use `codigo_municipio` no filtro `municipio_codigo`.")
def listar_municipios():
    with open(ARQUIVO_MUNICIPIOS, "r", encoding="utf-8") as arquivo:
        return json.load(arquivo)


@referencias_router.get("/referencias/naturezas", tags=["Referências"], response_model=list[Natureza], summary="As 7 naturezas de despesa",
                        description="Elementos de despesa do levantamento. Use `elemento` no filtro `elemento`. Qualquer outro elemento aparece como `OUTRA`.")
def listar_naturezas():
    return [{"elemento": e, "categoria": c} for e, c in NATUREZAS.items()]


@referencias_router.get("/referencias/portes", tags=["Referências"], response_model=list[Porte], summary="Portes e classificação MPE",
                        description="Portes que aparecem nos dados e a classificação de cada um: ME e EPP são `MPE` (assim como o MEI), "
                                    "`DEMAIS` é `OUTROS`. Use `porte` no filtro `porte`.")
def listar_portes():
    return [{"porte": p, "classificacao_mpe": c} for p, c in PORTES.items()]


@referencias_router.post("/recarregar", tags=["Admin"], summary="Limpar o cache em memória",
                         description="Descarta as respostas guardadas em memória. A ingestão já faz isso sozinha depois de cada carga. Não é exposto pelo nginx.")
def recarregar_dados():
    return {"status": "cache limpo", "entradas": limpar_cache_api()}


class ApagarBancoDadosRequest(BaseModel):
    senha: str


def _senhas_iguais(a: str, b: str) -> bool:
    # Hash antes de comparar: compare_digest com tamanhos diferentes vaza a diferença de tamanho.
    hash_a = hashlib.sha256(a.encode()).digest()
    hash_b = hashlib.sha256(b.encode()).digest()
    return hmac.compare_digest(hash_a, hash_b)


def _reiniciar_ingestoes_automaticas(state) -> list[str]:
    """Reinicia do zero as automáticas que estiverem ligadas (ver app/main.py)."""
    reiniciadas = []
    for nome, atributo in (("tce", "ingestao_automatica"), ("pncp", "ingestao_automatica_pncp")):
        automatica = getattr(state, atributo, None)
        if automatica is not None:
            automatica.reiniciar_agora()
            reiniciadas.append(nome)
    return reiniciadas


@referencias_router.post("/apagar-banco-dados", tags=["Admin"], summary="Apagar todos os dados do banco",
                         description="Esvazia todas as tabelas do banco (TRUNCATE CASCADE) e reinicia do zero as "
                                     "ingestões automáticas do TCE e do PNCP, se estiverem ligadas. Exige a senha "
                                     "configurada em DADOS_RESET_BANCO_SENHA. Ação irreversível, sem confirmação "
                                     "adicional. Não é exposto pelo nginx.")
def apagar_banco_dados(corpo: ApagarBancoDadosRequest, request: Request):
    senha_configurada = os.getenv("DADOS_RESET_BANCO_SENHA")

    if not senha_configurada:
        raise HTTPException(
            503, "Recurso desabilitado: defina DADOS_RESET_BANCO_SENHA no .env para habilitá-lo."
        )

    if not _senhas_iguais(corpo.senha, senha_configurada):
        raise HTTPException(401, "Senha inválida.")

    with engine.begin() as conexao:
        tabelas = conexao.execute(text(
            "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'alembic_version'"
        )).scalars().all()

        if tabelas:
            nomes = ", ".join(f'"{tabela}"' for tabela in tabelas)
            conexao.execute(text(f"TRUNCATE TABLE {nomes} RESTART IDENTITY CASCADE"))

    automacoes_reiniciadas = _reiniciar_ingestoes_automaticas(request.app.state)

    return {"tabelas_apagadas": len(tabelas), "automacoes_reiniciadas": automacoes_reiniciadas}
