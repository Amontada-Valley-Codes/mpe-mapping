"""Constantes utilizadas na limpeza das despesas municipais."""

DESPESAS_PRINCIPAIS = {
    "30": "Material de consumo",
    "32": "Distribuição gratuita",
    "35": "Consultoria",
    "39": "Outros serviços PJ",
    "40": "TIC PJ",
    "51": "Obras e instalações",
    "52": "Equipamentos e material permanente",
}

ELEMENTOS_DESPESA = tuple(DESPESAS_PRINCIPAIS)

COLECOES = (
    "empenhos",
    "pagamentos",
    "estornos",
    "orgaos",
    "unidades_orcamentarias",
    "empresas",
    "pendencias",
)

RESSALVA_PORTE = (
    "O porte é o cadastro atual, não o histórico da data do pagamento."
)

RESSALVA_ESCOPO = (
    "Somente credores CNPJ; totais não equivalem ao portal "
    "que inclui pessoas físicas."
)