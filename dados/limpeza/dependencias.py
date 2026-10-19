"""
Chama, em ordem:
    1. dependencias.py       → Orquestra todo o pipeline
    2. analise_ingestao.py   → Analisa a estrutura dos dados recebidos
    3. limpar_itens.py       → Limpa itens do TCE-CE
    4. limpar_dotacoes.py    → Limpa dotações (+ classifica as 7 despesas)
    5. limpar_empresas.py    → Limpa empresas (+ classifica MPE)
    6. limpar_pncp.py        → Limpa licitações do PNCP
    7. relacionamentos.py    → Valida relações entre itens, dotações e empresas
    8. preparar_banco.py     → Prepara os dados para o Supabase
    9. validar_final.py      → Gera o relatório de validação final
"""
"""Orquestrador das limpezas de TCE-CE, OpenCNPJ e PNCP.

Execute a partir da pasta dados:
    python -m limpeza.dependencias

Ou importe executar_pipeline com dados já coletados, ou
executar_com_filtros para consultar as APIs por argumentos da função.
"""

import argparse
import json
import io
import re
from contextlib import redirect_stdout
from collections import Counter
from requests.exceptions import RequestException
from pathlib import Path

from ingestion.ingestao import buscar_dados
from ingestion.pncp import consultar_licitacoes_pncp
from limpeza.analise_ingestao import analisar_campos, CAMPOS_ITENS
from limpeza.limpar_itens import limpar_itens
from limpeza.limpar_dotacoes import limpar_dotacoes_com_diagnostico
from limpeza.limpar_empresas import limpar_empresas
from limpeza.limpar_pncp import limpar_licitacoes
from limpeza.relacionamentos import validar_relacionamentos
from limpeza.preparar_banco import preparar_dados_para_banco
from limpeza.validar_final import validar_dados_finais, imprimir_relatorio


def _secao(titulo):
    print("\n" + "=" * 68)
    print(titulo)
    print("=" * 68)


def _indicador(nome, valor):
    print(f"  {nome:<39} {valor}")


def _imprimir_relatorio_organizado(
    itens_brutos, itens_limpos, dotacoes_brutas, dotacoes_limpas,
    empresas_brutas, empresas_limpas, pncp_brutos, resultado_pncp,
    motivos_descarte_dotacoes, relacionamentos, relatorio, filtros=None,
):
    """Apresenta os resultados sem alterar a limpeza ou o retorno do pipeline."""
    _secao("RELATÓRIO GERAL DE LIMPEZA - MPE MAPPING")
    _indicador("Registros recebidos (total)", sum(map(len, (
        itens_brutos, dotacoes_brutas, empresas_brutas, pncp_brutos
    ))))
    _indicador("Registros após limpeza (total)", sum(map(len, (
        itens_limpos, dotacoes_limpas, empresas_limpas, resultado_pncp["validos"]
    ))))

    _secao("FILTROS DA CONSULTA")
    if filtros:
        _indicador("Município TCE", filtros.get("codigo_municipio", "Não informado"))
        def formatar_data(valor):
            valor = str(valor or "")
            if re.fullmatch(r"\d{8}", valor):
                return f"{valor[6:8]}/{valor[4:6]}/{valor[:4]}"
            return valor or "Não informado"
        _indicador("Período", f"{formatar_data(filtros.get('data_inicio'))} a {formatar_data(filtros.get('data_fim'))}")
        _indicador("Modalidade PNCP", filtros.get("modalidade", "Não informado"))
        _indicador("UF PNCP", filtros.get("uf") or "Todas")
        _indicador("Município IBGE PNCP", filtros.get("codigo_municipio_ibge") or "Não filtrado")
        _indicador("Limite de páginas PNCP", filtros.get("limite_paginas", "Não informado"))
    else:
        print("  Filtros não registrados neste cache antigo.")
        print("  Faça uma nova consulta com --atualizar para registrá-los.")

    _secao("1. TCE-CE | ITENS E DOTAÇÕES")
    _indicador("Itens (recebidos -> limpos)", f"{len(itens_brutos)} -> {len(itens_limpos)}")
    _indicador("Dotações (recebidas -> limpas)", f"{len(dotacoes_brutas)} -> {len(dotacoes_limpas)}")
    _indicador("Dotações descartadas", len(motivos_descarte_dotacoes))
    if motivos_descarte_dotacoes:
        print("  Motivos de descarte:")
        for entrada in motivos_descarte_dotacoes:
            numero = entrada["dotacao"].get("numero_licitacao", "não informado")
            print(f"    - Licitação {numero}: {entrada['motivo']}")

    _secao("2. OPENCNPJ | EMPRESAS")
    _indicador("Empresas (recebidas -> limpas)", f"{len(empresas_brutas)} -> {len(empresas_limpas)}")
    print("  Classificação MPE e campos em branco: ver validação detalhada.")

    _secao("3. PNCP | LICITAÇÕES")
    _indicador("Licitações (recebidas -> mantidas)", f"{len(pncp_brutos)} -> {len(resultado_pncp['validos'])}")
    _indicador("Alertas de validação", len(resultado_pncp["erros"]))
    _indicador("Duplicatas identificadas na limpeza", len(resultado_pncp["duplicados"]))
    for tipo, quantidade in sorted(Counter(
        alerta.get("tipo", "erro_validacao") for alerta in resultado_pncp["erros"]
    ).items()):
        _indicador(f"Alerta: {tipo}", quantidade)
    print("  Nota: a ingestão do PNCP pode filtrar registros antes da limpeza.")

    _secao("4. RELACIONAMENTOS E PERSISTÊNCIA")
    _indicador("Itens sem dotação", len(relacionamentos["itens_sem_dotacao"]))
    _indicador("Itens sem empresa", len(relacionamentos["itens_sem_empresa"]))
    _indicador("Dotações sem item", len(relacionamentos["dotacoes_sem_item"]))
    _indicador("TCE/OpenCNPJ prontos para persistência",
               "SIM" if relatorio["pronto_para_persistencia"] else "NÃO")
    _indicador("PNCP preparado para Supabase", "NÃO IMPLEMENTADO")

    _secao("5. INDICADORES DETALHADOS | TCE E OPENCNPJ")
    # Captura a apresentação da validação original, preservando a lógica,
    # mas evitando cabeçalhos e contagens já mostradas nas seções 1 e 2.
    buffer = io.StringIO()
    with redirect_stdout(buffer):
        imprimir_relatorio(relatorio)

    linhas = buffer.getvalue().splitlines()
    pular_contagens = False
    for linha in linhas:
        texto = linha.strip()
        if texto == "Contagem de registros (antes -> depois da limpeza):":
            pular_contagens = True
            continue
        if pular_contagens:
            if not texto or re.match(r"^(itens|dotacoes|empresas):", texto):
                continue
            pular_contagens = False
        if not texto or set(texto) <= {"="}:
            continue
        if texto in {"RELATÓRIO DE VALIDAÇÃO FINAL", "Pronto para persistência: True", "Pronto para persistência: False"}:
            continue
        if texto.startswith("Quantidade de empresas:"):
            continue
        # Formata valores já apresentados pela função original em padrão BR.
        def moeda_brasileira(match):
            valor = float(match.group(1).replace(",", ""))
            return "R$ " + f"{valor:,.2f}".replace(",", "§").replace(".", ",").replace("§", ".")
        linha = re.sub(r"R\$\s*([0-9][0-9,]*\.[0-9]{2})", moeda_brasileira, linha)
        print(linha)

def executar_pipeline(dados_brutos):
    """Limpa dados já coletados; PNCP é opcional em dados_brutos['pncp']."""
    itens_brutos = dados_brutos["itens"]
    dotacoes_brutas = dados_brutos["dotacoes"]
    empresas_brutas = dados_brutos["empresas"]
    pncp_brutos = dados_brutos.get("pncp", [])

    print(
        f"Recebido: {len(itens_brutos)} itens, "
        f"{len(dotacoes_brutas)} dotações, "
        f"{len(empresas_brutas)} empresas, "
        f"{len(pncp_brutos)} licitações PNCP."
    )

    if itens_brutos:
        analise = analisar_campos(itens_brutos[0], CAMPOS_ITENS["uteis"])
        if analise["campos_faltando"]:
            print(f"AVISO: campos esperados não vieram: {analise['campos_faltando']}")

    print("Limpando itens...")
    itens_limpos = limpar_itens(itens_brutos)

    print("Limpando dotações...")
    dotacoes_limpas, motivos_descarte_dotacoes = limpar_dotacoes_com_diagnostico(
        dotacoes_brutas
    )
    print("Limpando empresas...")
    empresas_limpas = limpar_empresas(empresas_brutas)

    print("Limpando licitações do PNCP...")
    resultado_pncp = limpar_licitacoes(pncp_brutos)
    print(f"Licitações PNCP limpas: {len(resultado_pncp['validos'])}")
    print(f"Alertas PNCP: {len(resultado_pncp['erros'])}")
    print(f"Duplicados PNCP: {len(resultado_pncp['duplicados'])}")

    print("Validando relacionamentos...")
    relacionamentos = validar_relacionamentos(
        itens_limpos, dotacoes_limpas, empresas_limpas
    )
    itens_validados = relacionamentos["itens_validados"]

    if relacionamentos["itens_sem_dotacao"]:
        print(
            f"AVISO: {len(relacionamentos['itens_sem_dotacao'])} item(ns) "
            "sem dotação vinculada."
        )
    if relacionamentos["itens_sem_empresa"]:
        print(
            f"AVISO: {len(relacionamentos['itens_sem_empresa'])} item(ns) "
            "sem empresa vinculada."
        )
    if relacionamentos["dotacoes_sem_item"]:
        print(
            f"AVISO: {len(relacionamentos['dotacoes_sem_item'])} dotação(ões) "
            "sem item correspondente."
        )

    print("Preparando dados para o banco...")
    dados_para_banco = preparar_dados_para_banco(
        itens_validados, dotacoes_limpas, empresas_limpas
    )

    relatorio = validar_dados_finais(
        itens_brutos,
        itens_limpos,
        dotacoes_brutas,
        dotacoes_limpas,
        empresas_brutas,
        empresas_limpas,
    )
    # Acrescenta resultados do PNCP sem mudar as funções existentes.
    relatorio["pncp"] = {
        "recebidos": len(pncp_brutos),
        "validos": len(resultado_pncp["validos"]),
        "alertas": resultado_pncp["erros"],
        "duplicados": resultado_pncp["duplicados"],
    }
    _imprimir_relatorio_organizado(
        itens_brutos, itens_limpos, dotacoes_brutas, dotacoes_limpas,
        empresas_brutas, empresas_limpas, pncp_brutos, resultado_pncp,
        motivos_descarte_dotacoes, relacionamentos, relatorio,
        filtros=dados_brutos.get("_filtros_consulta"),
    )

    # A estrutura original de dados_para_banco não é alterada:
    # PNCP precisa de mapeamento próprio antes de persistir no Supabase.
    return dados_para_banco, relatorio


def executar_com_ingestao_tce(codigo_municipio, data_inicio, data_fim, pncp=None):
    """Busca TCE/OpenCNPJ e aceita uma lista PNCP obtida separadamente."""
    dados_brutos = buscar_dados(codigo_municipio, data_inicio, data_fim)
    if pncp is not None:
        dados_brutos["pncp"] = pncp
    return executar_pipeline(dados_brutos)


# Dados brutos ficam fora da pasta de código e não são modificados pela limpeza.
CAMINHO_CACHE = Path(__file__).resolve().parents[1] / "cache" / "dados_brutos.json"


def salvar_dados_brutos(dados_brutos):
    CAMINHO_CACHE.parent.mkdir(parents=True, exist_ok=True)
    # Arquivo temporário evita sobrescrever um cache bom com JSON incompleto.
    temporario = CAMINHO_CACHE.with_suffix(".tmp")
    with temporario.open("w", encoding="utf-8") as arquivo:
        json.dump(dados_brutos, arquivo, ensure_ascii=False, indent=2, default=str)
    temporario.replace(CAMINHO_CACHE)
    print(f"Dados brutos salvos em: {CAMINHO_CACHE}")


def carregar_dados_brutos():
    if not CAMINHO_CACHE.is_file():
        raise FileNotFoundError(
            f"Nenhum dado salvo encontrado em {CAMINHO_CACHE}. "
            "Faça primeiro uma consulta com --atualizar e os parâmetros necessários."
        )
    with CAMINHO_CACHE.open("r", encoding="utf-8") as arquivo:
        dados = json.load(arquivo)
    for chave in ("itens", "dotacoes", "empresas", "pncp"):
        if chave not in dados or not isinstance(dados[chave], list):
            raise ValueError(f"Cache inválido: a chave '{chave}' deve conter uma lista.")
    return dados


def mostrar_relatorio_parcial(dados_brutos, falhas):
    """Mostra o que foi possível analisar sem simular resultados do TCE."""
    pncp = dados_brutos.get("pncp", [])
    resultado = limpar_licitacoes(pncp)
    print("\n" + "=" * 70)
    print("RESULTADO GERAL DAS LIMPEZAS")
    print("=" * 70)
    print("TCE-CE / OpenCNPJ: NÃO PROCESSADOS (falha na consulta ao TCE)")
    print(f"PNCP: {len(pncp)} recebidas / {len(resultado['validos'])} mantidas")
    print(f"PNCP: {len(resultado['erros'])} alertas / {len(resultado['duplicados'])} duplicadas")
    print("\nRELATÓRIO DE VALIDAÇÃO - PNCP")
    for tipo, total in sorted(Counter(a.get("tipo", "outro") for a in resultado["erros"]).items()):
        print(f"  {tipo}: {total}")
    print("\nFONTES COM FALHA:")
    for fonte, motivo in falhas.items():
        print(f"  {fonte}: {motivo}")
    print("\nPersistência: NÃO AVALIADA para TCE/OpenCNPJ.")
    print("Nota: a ingestão PNCP pode filtrar registros antes da limpeza.")


def executar_com_filtros(
    codigo_municipio,
    data_inicio,
    data_fim,
    modalidade,
    uf=None,
    codigo_municipio_ibge=None,
    limite_paginas=2,
):
    """Busca dados nas APIs pelos filtros informados e executa as limpezas.

    Datas para o TCE-CE: AAAAMMDD (ex.: 20260101).
    O município TCE não filtra automaticamente o PNCP: use
    codigo_municipio_ibge para restringir também a consulta PNCP.

    Retorna (dados_para_banco, relatorio), como executar_pipeline.
    Não altera o cache nem solicita entrada interativa.
    """
    print("Consultando TCE e OpenCNPJ...")
    dados_brutos = buscar_dados(
        codigo_municipio=codigo_municipio,
        data_inicio=data_inicio,
        data_fim=data_fim,
    )

    print("Consultando PNCP...")
    dados_brutos["pncp"] = consultar_licitacoes_pncp(
        data_inicial=data_inicio,
        data_final=data_fim,
        modalidade=modalidade,
        uf=uf,
        codigo_municipio_ibge=codigo_municipio_ibge,
        limite_paginas=limite_paginas,
    )

    dados_brutos["_filtros_consulta"] = {
        "codigo_municipio": codigo_municipio,
        "data_inicio": data_inicio,
        "data_fim": data_fim,
        "modalidade": modalidade,
        "uf": uf,
        "codigo_municipio_ibge": codigo_municipio_ibge,
        "limite_paginas": limite_paginas,
    }
    return executar_pipeline(dados_brutos)


def main():
    parser = argparse.ArgumentParser(
        description="Executa as limpezas do TCE, OpenCNPJ e PNCP com dados salvos ou atualizados."
    )
    parser.add_argument("--atualizar", action="store_true", help="Consulta as APIs e atualiza o cache")
    parser.add_argument("--municipio-tce", help="Código do município no TCE-CE")
    parser.add_argument("--inicio", help="Data inicial (formato aceito pelo TCE e PNCP)")
    parser.add_argument("--fim", help="Data final (formato aceito pelo TCE e PNCP)")
    parser.add_argument("--modalidade", type=int, help="Código da modalidade PNCP, por exemplo 6")
    parser.add_argument("--uf", help="UF da consulta PNCP, por exemplo CE")
    parser.add_argument("--municipio-ibge", help="Código IBGE de 7 dígitos para filtrar PNCP")
    parser.add_argument("--limite-paginas", type=int, default=2, help="Páginas do PNCP (padrão: 2)")
    args = parser.parse_args()

    if args.atualizar:
        faltando = [nome for nome, valor in (
            ("--municipio-tce", args.municipio_tce),
            ("--inicio", args.inicio),
            ("--fim", args.fim),
            ("--modalidade", args.modalidade),
        ) if valor is None or valor == ""]
        if faltando:
            parser.error("Com --atualizar, informe: " + ", ".join(faltando))

        dados_brutos = {"itens": [], "dotacoes": [], "empresas": [], "pncp": []}
        falhas = {}
        print("Consultando TCE e OpenCNPJ...")
        try:
            recebidos = buscar_dados(args.municipio_tce, args.inicio, args.fim)
            dados_brutos.update(recebidos)
        except RequestException as erro:
            falhas["TCE/OpenCNPJ"] = str(erro)
            print("AVISO: falha na consulta TCE/OpenCNPJ. Continuando com PNCP.")

        print("Consultando PNCP...")
        try:
            dados_brutos["pncp"] = consultar_licitacoes_pncp(
                data_inicial=args.inicio,
                data_final=args.fim,
                modalidade=args.modalidade,
                uf=args.uf,
                codigo_municipio_ibge=args.municipio_ibge,
                limite_paginas=args.limite_paginas,
            )
        except RequestException as erro:
            falhas["PNCP"] = str(erro)
            print("AVISO: falha na consulta PNCP.")
        dados_brutos["_filtros_consulta"] = {
            "codigo_municipio": args.municipio_tce,
            "data_inicio": args.inicio,
            "data_fim": args.fim,
            "modalidade": args.modalidade,
            "uf": args.uf,
            "codigo_municipio_ibge": args.municipio_ibge,
            "limite_paginas": args.limite_paginas,
        }
        dados_brutos["_falhas_consulta"] = falhas
        # Não substitui um cache íntegro por uma coleta incompleta.
        if not falhas:
            salvar_dados_brutos(dados_brutos)
        else:
            if not CAMINHO_CACHE.exists():
                salvar_dados_brutos(dados_brutos)
                print("Cache parcial salvo com indicação das fontes que falharam.")
            else:
                print("Cache anterior preservado: houve falha em uma ou mais fontes.")
    else:
        print("Carregando dados brutos salvos...")
        try:
            dados_brutos = carregar_dados_brutos()
        except (FileNotFoundError, ValueError) as erro:
            parser.exit(1, f"ERRO: {erro}\n")
        falhas = dados_brutos.get("_falhas_consulta", {})

    if "TCE/OpenCNPJ" in falhas:
        mostrar_relatorio_parcial(dados_brutos, falhas)
        return

    _, relatorio = executar_pipeline(dados_brutos)
    if "PNCP" in falhas:
        print("ATENÇÃO: PNCP indisponível nesta execução; zero não representa ausência de licitações.")
    if relatorio["pronto_para_persistencia"]:
        print("\nTCE/OpenCNPJ: prontos para a próxima etapa de persistência.")
    else:
        print("\nTCE/OpenCNPJ: revise o relatório antes de persistir.")
    print("PNCP: integrado à limpeza e ao relatório; envio ao Supabase não implementado.")


if __name__ == "__main__":
    main()


