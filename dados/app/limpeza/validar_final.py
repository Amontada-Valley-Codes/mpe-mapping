"""
Relatório e validação final da limpeza (LIM-10).

O relatório é um dict serializável em JSON, no formato da tabela
relatorios_limpeza: os campos de CAMPOS_RELATORIO viram colunas e o dict
inteiro vai para a coluna JSONB.

Critérios de bloqueio (pronto_para_persistencia = False). Nada é gravado
nas tabelas de dados, só o relatório:
    - pagamento sem empenho (órfão);
    - empenho sem empresa ou sem unidade orçamentária, unidade sem órgão;
    - empenho ou pagamento repetido com conteúdo conflitante.
Divergências de estorno, descartes com motivo e pendências cadastrais são
reportados, mas não bloqueiam: a revisão é humana.
"""
from collections import Counter
from decimal import Decimal

from app.database.referencias import NATUREZAS
from app.limpeza.limpar_despesas import contar_motivos

AMOSTRA = 5  # quantos exemplos de cada problema entram no relatório


def _soma(registros, campo) -> Decimal:
    return sum((r[campo] for r in registros), Decimal("0"))


def _percentual_em_branco(registros, colunas) -> float:
    """% de campos vazios entre as colunas informadas (0 para coleção vazia)."""
    total = len(registros) * len(colunas)
    if not total:
        return 0.0
    vazios = sum(1 for r in registros for c in colunas if r.get(c) in (None, ""))
    return round(vazios / total * 100, 2)


def gerar_relatorio(
    *, brutos: dict, limpos: dict, descartes: dict, conflitos: list, orfaos: list,
    divergencias_estorno: list, relacionamentos: dict, parametros: dict | None = None,
) -> dict:
    empenhos, pagamentos = limpos["empenhos"], limpos["pagamentos"]
    liquidos = [p for p in pagamentos if not p["estornado"]]
    estornados = [p for p in pagamentos if p["estornado"]]
    empresas_por_cnpj = {e["cnpj"]: e for e in limpos["empresas"]}
    empenho_por_id = {e["id_empenho"]: e for e in empenhos}

    por_natureza = {
        elemento: {"categoria": categoria, "valor_pago": Decimal("0"), "pagamentos": 0}
        for elemento, categoria in NATUREZAS.items()
    }
    por_porte: dict[str, dict] = {}
    for pagamento in liquidos:
        empenho = empenho_por_id[pagamento["id_empenho"]]
        elemento = empenho["elemento"] if empenho["elemento"] in NATUREZAS else "OUTRA"
        natureza = por_natureza.setdefault(elemento, {"categoria": "OUTRA", "valor_pago": Decimal("0"), "pagamentos": 0})
        natureza["valor_pago"] += pagamento["valor_pago"]
        natureza["pagamentos"] += 1
        porte = empresas_por_cnpj.get(empenho["cnpj"], {}).get("porte_empresa") or "NÃO INFORMADO"
        grupo = por_porte.setdefault(porte, {"valor_pago": Decimal("0"), "pagamentos": 0})
        grupo["valor_pago"] += pagamento["valor_pago"]
        grupo["pagamentos"] += 1

    bloqueios = []
    for nome, itens in (
        ("pagamentos sem empenho", orfaos),
        ("empenhos sem empresa", relacionamentos["empenhos_sem_empresa"]),
        ("empenhos sem unidade orçamentária", relacionamentos["empenhos_sem_unidade"]),
        ("unidades sem órgão", relacionamentos["unidades_sem_orgao"]),
        ("documentos repetidos com conteúdo conflitante", conflitos),
    ):
        if itens:
            bloqueios.append(f"{len(itens)} {nome}")

    todos_descartes = [d for lista in descartes.values() for d in lista]
    colunas_vazias = {
        "empresas": ("razao_social", "porte_empresa", "cnae_principal", "municipio", "uf"),
        "empenhos": ("nome_negociante", "codigo_funcao", "codigo_fonte"),
        "orgaos": ("nome_orgao",),
        "unidades_orcamentarias": ("nome_unidade",),
    }

    return {
        **(parametros or {}),
        "valor_empenhado": _soma(empenhos, "valor_empenhado"),
        "valor_pago_bruto": _soma(pagamentos, "valor_pago"),
        "valor_estornado": _soma(estornados, "valor_pago"),
        "valor_pago_liquido": _soma(liquidos, "valor_pago"),
        "quantidade_pagamentos_orfaos": len(orfaos),
        "quantidade_divergencias_estorno": len(divergencias_estorno),
        "quantidade_pendencias_cadastrais": len(limpos["pendencias_cadastrais"]),
        "contagens": {
            nome: {"bruto": len(brutos.get(chave, [])), "limpo": len(limpos[nome])}
            for nome, chave in (
                ("empenhos", "empenhos"), ("pagamentos", "pagamentos"), ("estornos", "estornos"),
                ("orgaos", "orgaos"), ("unidades_orcamentarias", "unidades_orcamentarias"),
                ("empresas", "empresas"),
            )
        },
        "por_natureza": por_natureza,
        "por_porte": por_porte,
        "empenhos_fora_das_7_naturezas": sum(1 for e in empenhos if e["elemento"] not in NATUREZAS),
        "percentual_em_branco": {n: _percentual_em_branco(limpos[n], c) for n, c in colunas_vazias.items()},
        "descartes": {**contar_motivos(todos_descartes)},
        "amostra_descartes": todos_descartes[:AMOSTRA],
        "pagamentos_orfaos": {"quantidade": len(orfaos), "amostra": orfaos[:AMOSTRA]},
        "divergencias_estorno": {
            "por_tipo": dict(Counter(d["tipo"] for d in divergencias_estorno)),
            "amostra": divergencias_estorno[:AMOSTRA],
        },
        "relacionamentos": {nome: {"quantidade": len(v), "amostra": v[:AMOSTRA]} for nome, v in relacionamentos.items()},
        "conflitos": conflitos[:AMOSTRA],
        "bloqueios": bloqueios,
        "pronto_para_persistencia": not bloqueios,
    }


def imprimir_relatorio(relatorio: dict) -> None:
    print("\n=== Relatório da limpeza ===")
    for nome, c in relatorio["contagens"].items():
        print(f"  {nome}: {c['bruto']} recebidos -> {c['limpo']} limpos")
    print(f"  empenhado: R$ {relatorio['valor_empenhado']}")
    print(f"  pago bruto: R$ {relatorio['valor_pago_bruto']} | estornado: R$ {relatorio['valor_estornado']}"
          f" | líquido: R$ {relatorio['valor_pago_liquido']}")
    print(f"  pendências cadastrais: {relatorio['quantidade_pendencias_cadastrais']}")
    print(f"  divergências de estorno: {relatorio['quantidade_divergencias_estorno']}")
    if relatorio["descartes"]:
        print(f"  descartes: {relatorio['descartes']}")
    if relatorio["bloqueios"]:
        print(f"  BLOQUEADO: {'; '.join(relatorio['bloqueios'])}")
    else:
        print("  pronto para persistência.")
