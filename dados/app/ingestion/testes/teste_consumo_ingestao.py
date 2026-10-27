from app.ingestion.ingestao import buscar_dados

dados = buscar_dados(
    codigo_municipio="010",
    data_inicio="2026-01-01",
    data_fim="2026-01-31",
)


print("=" * 70)
print("DADOS RECEBIDOS DA INGESTÃO")
print("=" * 70)

#são os itens/licitações retornados pelo TCE
print(f"\nItens recebidos: {len(dados['itens'])}")

#são os registros de dotação/natureza da despesa retornados pelo TCE
print(f"Dotações recebidas: {len(dados['dotacoes'])}")

#são os CNPJs únicos encontrados nos itens e consultados no OpenCNPJ
print(f"Empresas recebidas: {len(dados['empresas'])}")


# ============================================================
# ITENS
# ============================================================

print("\n" + "=" * 70)
print("EXEMPLO DE ITEM")
print("=" * 70)

if dados["itens"]:
    print(dados["itens"][0])


# ============================================================
# DOTAÇÕES
# ============================================================

print("\n" + "=" * 70)
print("EXEMPLO DE DOTAÇÃO")
print("=" * 70)

if dados["dotacoes"]:
    print(dados["dotacoes"][0])


# ============================================================
# EMPRESAS
# ============================================================

print("\n" + "=" * 70)
print("EXEMPLO DE EMPRESA")
print("=" * 70)

if dados["empresas"]:
    print(dados["empresas"][0])