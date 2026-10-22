from app.ingestion.opencnpj import buscar_empresa_opencnpj


CNPJ = "00430571000166"


print("=" * 70)
print("CONSULTANDO OPENCNPJ")
print("=" * 70)


empresa = buscar_empresa_opencnpj(CNPJ)


if empresa is None:
    print("\nEmpresa não encontrada.")
    exit()


print("\nEmpresa encontrada!")

print(
    "CNPJ:",
    empresa.get("cnpj")
)

print(
    "Razão social:",
    empresa.get("razao_social")
)

print(
    "Nome fantasia:",
    empresa.get("nome_fantasia")
)

print(
    "Situação cadastral:",
    empresa.get("situacao_cadastral")
)

print(
    "Porte:",
    empresa.get("porte_empresa")
)

print(
    "Capital social:",
    empresa.get("capital_social")
)