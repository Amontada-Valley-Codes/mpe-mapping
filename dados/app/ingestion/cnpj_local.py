"""Base local do CNPJ, montada com os dados abertos da Receita Federal.

A ingestão consulta aqui antes do OpenCNPJ (que limita as requisições por IP).
Os CNPJs que não estiverem na base, como os de outras UFs, continuam indo ao OpenCNPJ.

Importar (baixa uns 7 GB, usa pasta temporária e leva um bom tempo), em dados/:

    python -m app.ingestion.cnpj_local                 # mês mais recente, UF CE
    python -m app.ingestion.cnpj_local --mes 2026-10 --uf CE --uf PI
"""
import argparse
import csv
import io
import re
import tempfile
import zipfile
from datetime import date
from pathlib import Path

import requests
from psycopg2.extras import execute_values

URL_RFB = "https://arquivos.receitafederal.gov.br/public.php/webdav"
# Token do link público de compartilhamento dos dados abertos do CNPJ (não é segredo).
TOKEN_RFB = "YggdBLfdninEJX9"
TIMEOUT = (15, 120)
LOTE = 20000
ARQUIVOS_POR_TIPO = 10  # Empresas0..9 e Estabelecimentos0..9

SITUACOES = {"01": "NULA", "02": "ATIVA", "03": "SUSPENSA", "04": "INAPTA", "08": "BAIXADA"}


def _requisitar(metodo, caminho, **args):
    return requests.request(metodo, f"{URL_RFB}/{caminho}", auth=(TOKEN_RFB, ""), timeout=TIMEOUT, **args)


def mes_mais_recente():
    """Último mês (AAAA-MM) da RFB que já tem os arquivos de estabelecimentos."""
    resposta = _requisitar("PROPFIND", "", headers={"Depth": "1"})
    resposta.raise_for_status()
    for mes in sorted(set(re.findall(r"/webdav/(\d{4}-\d{2})/", resposta.text)), reverse=True):
        if _requisitar("HEAD", f"{mes}/Estabelecimentos0.zip").status_code == 200:
            return mes
    raise RuntimeError("Nenhum mês com arquivos de estabelecimentos na base da Receita")


def _baixar(mes, nome, pasta):
    destino = Path(pasta) / nome
    for tentativa in range(3):
        try:
            with _requisitar("GET", f"{mes}/{nome}", stream=True) as resposta:
                resposta.raise_for_status()
                with open(destino, "wb") as arquivo:
                    for pedaco in resposta.iter_content(1 << 20):
                        arquivo.write(pedaco)
            return destino
        except requests.exceptions.RequestException as erro:
            if tentativa == 2:
                raise
            print(f"Falha ao baixar {nome} ({erro}); tentando de novo", flush=True)


def _linhas(caminho_zip):
    """Linhas dos CSVs de um zip da RFB (ISO-8859-1, separador ';')."""
    with zipfile.ZipFile(caminho_zip) as pacote:
        for nome in pacote.namelist():
            with pacote.open(nome) as arquivo:
                yield from csv.reader(io.TextIOWrapper(arquivo, encoding="latin-1", newline=""), delimiter=";")


def _data(valor):
    try:
        return date(int(valor[:4]), int(valor[4:6]), int(valor[6:8]))
    except (ValueError, TypeError):
        return None  # '00000000' e vazio


def _codigos(mes, nome, pasta):
    caminho = _baixar(mes, nome, pasta)
    tabela = {linha[0]: linha[1].strip() for linha in _linhas(caminho) if len(linha) >= 2}
    caminho.unlink()
    return tabela


def _gravar_lotes(cursor, sql, linhas, template=None):
    lote, total = [], 0
    for linha in linhas:
        lote.append(linha)
        if len(lote) >= LOTE:
            execute_values(cursor, sql, lote, template=template)
            total += len(lote)
            lote = []
    if lote:
        execute_values(cursor, sql, lote, template=template)
        total += len(lote)
    return total


def importar(mes=None, ufs=("CE",)):
    """Substitui a tabela cnpj_rfb pelos CNPJs das UFs informadas. Tudo numa transação."""
    from app.database.db import engine

    ufs = {uf.upper() for uf in ufs}
    mes = mes or mes_mais_recente()
    print(f"Base do CNPJ {mes} | UFs {sorted(ufs)}", flush=True)

    conexao = engine.raw_connection()
    try:
        cursor = conexao.cursor()
        with tempfile.TemporaryDirectory(prefix="cnpj_rfb_") as pasta:
            municipios = _codigos(mes, "Municipios.zip", pasta)
            naturezas = _codigos(mes, "Naturezas.zip", pasta)
            cursor.execute("DELETE FROM cnpj_rfb")
            basicos = set()

            def estabelecimentos(caminho):
                for linha in _linhas(caminho):
                    if len(linha) > 20 and linha[19] in ufs:
                        basicos.add(linha[0])
                        yield (linha[0] + linha[1] + linha[2], linha[0], linha[4].strip(),
                               SITUACOES.get(linha[5]), municipios.get(linha[20]), linha[19],
                               linha[11], _data(linha[10]), mes)

            for i in range(ARQUIVOS_POR_TIPO):
                caminho = _baixar(mes, f"Estabelecimentos{i}.zip", pasta)
                gravados = _gravar_lotes(
                    cursor,
                    "INSERT INTO cnpj_rfb (cnpj, cnpj_basico, nome_fantasia, situacao_cadastral, municipio, uf, "
                    "cnae_principal, data_inicio_atividade, referencia) VALUES %s ON CONFLICT (cnpj) DO NOTHING",
                    estabelecimentos(caminho))
                caminho.unlink()
                print(f"Estabelecimentos{i}: {gravados} CNPJs das UFs pedidas", flush=True)

            def empresas(caminho):
                for linha in _linhas(caminho):
                    if len(linha) >= 6 and linha[0] in basicos:
                        yield (linha[0], linha[1].strip(), naturezas.get(linha[2]), linha[5])

            for i in range(ARQUIVOS_POR_TIPO):
                caminho = _baixar(mes, f"Empresas{i}.zip", pasta)
                _gravar_lotes(
                    cursor,
                    "UPDATE cnpj_rfb t SET razao_social = v.r, natureza_juridica = v.n, porte_empresa = v.p "
                    "FROM (VALUES %s) AS v(b, r, n, p) WHERE t.cnpj_basico = v.b",
                    empresas(caminho))
                caminho.unlink()
                print(f"Empresas{i} aplicada", flush=True)

            def simples(caminho):
                for linha in _linhas(caminho):
                    if len(linha) >= 5 and linha[0] in basicos:
                        yield (linha[0], linha[1], linha[4])

            caminho = _baixar(mes, "Simples.zip", pasta)
            _gravar_lotes(
                cursor,
                "UPDATE cnpj_rfb t SET opcao_simples = v.s, opcao_mei = v.m "
                "FROM (VALUES %s) AS v(b, s, m) WHERE t.cnpj_basico = v.b",
                simples(caminho))
            caminho.unlink()
        # Quem não consta no arquivo do Simples nunca optou por ele.
        cursor.execute("UPDATE cnpj_rfb SET opcao_simples = 'N' WHERE opcao_simples IS NULL OR opcao_simples = ''")
        cursor.execute("UPDATE cnpj_rfb SET opcao_mei = 'N' WHERE opcao_mei IS NULL OR opcao_mei = ''")
        cursor.execute("SELECT count(*) FROM cnpj_rfb")
        total = cursor.fetchone()[0]
        conexao.commit()
    except BaseException:
        conexao.rollback()
        raise
    finally:
        conexao.close()
    print(f"Concluído: {total} CNPJs na base local ({mes})", flush=True)
    return total


def buscar_empresas_locais(cnpjs):
    """{cnpj: cadastro no formato do OpenCNPJ} dos CNPJs que estão na base local.

    Qualquer falha (sem banco configurado, tabela ausente, base vazia) devolve {}:
    a ingestão então consulta tudo no OpenCNPJ, como antes.
    """
    if not cnpjs:
        return {}
    try:
        from sqlalchemy import text

        from app.database.db import engine_leitura

        with engine_leitura.connect() as conexao:
            linhas = conexao.execute(
                text("SELECT cnpj, razao_social, nome_fantasia, situacao_cadastral, municipio, uf, "
                     "natureza_juridica, cnae_principal, porte_empresa, data_inicio_atividade, "
                     "opcao_simples, opcao_mei, referencia FROM cnpj_rfb WHERE cnpj = ANY(:cnpjs)"),
                {"cnpjs": list(cnpjs)}).mappings().all()
    except Exception as erro:
        print(f"Base local do CNPJ indisponível ({type(erro).__name__}); usando só o OpenCNPJ", flush=True)
        return {}

    encontrados = {}
    for linha in linhas:
        dados = dict(linha)
        dados["referencia_base_cadastral"] = dados.pop("referencia")
        inicio = dados["data_inicio_atividade"]
        dados["data_inicio_atividade"] = inicio.isoformat() if inicio else None
        encontrados[dados["cnpj"]] = dados
    return encontrados


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Importa o cadastro de CNPJ dos dados abertos da Receita Federal")
    parser.add_argument("--mes", help="AAAA-MM; padrão: o mais recente disponível")
    parser.add_argument("--uf", action="append", help="UF a importar (repita para várias); padrão: CE")
    argumentos = parser.parse_args()
    importar(argumentos.mes, tuple(argumentos.uf or ("CE",)))
