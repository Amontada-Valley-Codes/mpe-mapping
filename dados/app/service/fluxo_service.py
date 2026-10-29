from app.database.empresas_existentes import buscar_empresas_no_banco
from app.ingestion.ingestao import buscar_dados
from app.limpeza.dependencias import executar_pipeline
from app.database.loader import salvar_no_banco


CODIGO_MUNICIPIO = "010"
DATA_INICIO = "2026-01-01"
DATA_FIM = "2026-01-31"


def fluxo_service(
    codigo_municipio: str = CODIGO_MUNICIPIO,
    data_inicio: str = DATA_INICIO,
    data_fim: str = DATA_FIM,
) -> dict:
    print(f"Iniciando fluxo para município {codigo_municipio} ({data_inicio} a {data_fim})")

    dados_brutos = buscar_dados(codigo_municipio, data_inicio, data_fim,
                                 empresas_no_banco=buscar_empresas_no_banco)

    dados_para_banco, relatorio = executar_pipeline(dados_brutos)
    print(f"Pipeline concluído: {relatorio}")

    try:
        salvar_no_banco(dados_para_banco)
    except Exception as e:
        print(f"Falha ao salvar dados no banco: {e}")
        raise

    print("Fluxo finalizado com sucesso")
    return relatorio