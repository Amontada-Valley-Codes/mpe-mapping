"""Listas de referência (para montar filtros) e operação interna."""
import json

from fastapi import APIRouter
from pydantic import BaseModel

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
