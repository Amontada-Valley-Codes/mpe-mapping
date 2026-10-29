"""
Dados das tabelas de referência (ref_municipios, ref_naturezas, ref_portes).

As migrações chamam `sincronizar_referencias` ao criar as tabelas. Para
reaplicar depois de editar municipios.json ou as listas abaixo:

    cd dados && .venv/bin/python -m app.database.referencias
"""
import json
from pathlib import Path

from sqlalchemy import text

ARQUIVO_MUNICIPIOS = Path(__file__).resolve().parents[1] / "municipios.json"

# As 7 naturezas do levantamento. Elemento fora desta lista aparece como "OUTRA"
# na vw_fato_despesa. É a constante única: a ingestão, a limpeza e as análises usam esta lista.
NATUREZAS = {
    "30": "Material de Consumo",
    "32": "Material/Bem/Serviço para Distribuição Gratuita",
    "35": "Serviços de Consultoria",
    "39": "Outros Serviços de Terceiros - PJ",
    "40": "Serviços de TIC - PJ",
    "51": "Obras e Instalações",
    "52": "Equipamentos e Material Permanente",
}

# Porte padronizado pela limpeza -> classificação usada nos indicadores.
PORTES = {
    "ME": "MPE",
    "EPP": "MPE",
    "DEMAIS": "OUTROS",
    "NÃO INFORMADO": "NÃO INFORMADO",
}


def carregar_municipios(arquivo: Path = ARQUIVO_MUNICIPIOS) -> list[dict]:
    with open(arquivo, encoding="utf-8") as f:
        elementos = json.load(f)["elements"]
    return [
        {
            "codigo_municipio": str(m["codigo_municipio"]).strip().zfill(3),
            "nome_municipio": str(m["nome_municipio"]).strip(),
            "codigo_ibge": str(m["codigo_municipio_ibge"]).strip() if m.get("codigo_municipio_ibge") else None,
            "uf": "CE",
        }
        for m in elementos
    ]


def sincronizar_referencias(conexao) -> None:
    """Insere ou atualiza as referências. Pode rodar quantas vezes quiser."""
    conexao.execute(
        text(
            "INSERT INTO ref_municipios (codigo_municipio, nome_municipio, codigo_ibge, uf) "
            "VALUES (:codigo_municipio, :nome_municipio, :codigo_ibge, :uf) "
            "ON CONFLICT (codigo_municipio) DO UPDATE SET nome_municipio = EXCLUDED.nome_municipio, "
            "codigo_ibge = EXCLUDED.codigo_ibge, uf = EXCLUDED.uf"
        ),
        carregar_municipios(),
    )
    conexao.execute(
        text(
            "INSERT INTO ref_naturezas (elemento, categoria_despesa) VALUES (:elemento, :categoria) "
            "ON CONFLICT (elemento) DO UPDATE SET categoria_despesa = EXCLUDED.categoria_despesa"
        ),
        [{"elemento": e, "categoria": c} for e, c in NATUREZAS.items()],
    )
    conexao.execute(
        text("DELETE FROM ref_naturezas WHERE NOT (elemento = ANY(:elementos))"),
        {"elementos": list(NATUREZAS)},
    )
    conexao.execute(
        text(
            "INSERT INTO ref_portes (porte, classificacao_mpe) VALUES (:porte, :classificacao) "
            "ON CONFLICT (porte) DO UPDATE SET classificacao_mpe = EXCLUDED.classificacao_mpe"
        ),
        [{"porte": p, "classificacao": c} for p, c in PORTES.items()],
    )


if __name__ == "__main__":
    from app.database.db import engine

    with engine.begin() as conexao:
        sincronizar_referencias(conexao)
    print("referências sincronizadas.")
