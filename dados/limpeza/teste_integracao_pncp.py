from ingestion.pncp import consultar_licitacoes_pncp
from limpeza.limpar_pncp import limpar_licitacoes

# Busca uma pequena quantidade de registros do PNCP
registros = consultar_licitacoes_pncp(
    data_inicial="20261001",
    data_final="20261015",
    modalidade=6,
    uf="CE",
    tamanho_pagina=50,
    limite_paginas=2,
)

print("Registros recebidos:", len(registros))

# Envia os registros para a limpeza
resultado = limpar_licitacoes(registros)

print("Licitações válidas:", len(resultado["validos"]))
print("Licitações com erro:", len(resultado["erros"]))
print("Licitações duplicadas:", len(resultado["duplicados"]))

# Mostra os erros, caso existam
for erro in resultado["erros"]:
    print(
        "Licitação com erro:",
        erro["numeroControlePNCP"],
        erro["erros"],
    )