from limpeza.limpar_pncp import limpar_licitacoes

registros = [
    {
        "numeroControlePNCP": "LIC-001",
        "anoCompra": 2026,
        "sequencialCompra": 1,
        "orgaoEntidade": {"cnpj": "11222333000181"},
    },
    {
        "numeroControlePNCP": "LIC-002",
        "anoCompra": 2026,
        "sequencialCompra": 2,
        "orgaoEntidade": {"cnpj": "11222333000181"},
    },
    {
        "numeroControlePNCP": "LIC-001",
        "anoCompra": 2026,
        "sequencialCompra": 1,
        "orgaoEntidade": {"cnpj": "11222333000181"},
    },
]

resultado = limpar_licitacoes(registros)

print("Válidos:", len(resultado["validos"]))
print("Erros:", len(resultado["erros"]))
print("Duplicados:", len(resultado["duplicados"]))

for duplicado in resultado["duplicados"]:
    print("Licitação duplicada:", duplicado["numeroControlePNCP"])