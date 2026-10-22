"""
Limpeza dos dados de DOTAÇÕES vindos da ingestão (TCE-CE)
+ classificação das 7 principais despesas.

Etapas aplicadas:
    1. Padronizar códigos de despesa
    2. Tratar valores das dotações
    3. Validar exercício orçamentário
    4. Relacionar dotação à licitação/item
    5. Classificar as 7 principais despesas
"""

import re
from datetime import datetime


# Mapa oficial: elemento de despesa -> nome da categoria (as 7 pedidas pelo chefe)
DESPESAS_PRINCIPAIS = {
    "30": "Material de Consumo",
    "32": "Material/Bem/Serviço para Distribuição Gratuita",
    "35": "Serviços de Consultoria",
    "39": "Outros Serviços de Terceiros - PJ",
    "40": "Serviços de TIC - PJ",
    "51": "Obras e Instalações",
    "52": "Equipamentos e Material Permanente",
}


def padronizar_codigo_elemento_despesa(codigo):
    """
    Padroniza o código de elemento de despesa e extrai o "elemento".

    O código vem no formato orçamentário brasileiro, ex: '33903900'
    (categoria econômica=3, grupo=3, modalidade=90, elemento=39, subelemento=00).
    O "elemento" (2 dígitos que definem a categoria de despesa) fica
    nas posições 5 e 6 da string.
    """
    if not codigo:
        return None, None

    codigo = re.sub(r"\D", "", str(codigo))  # mantém só números

    if len(codigo) < 6:
        return codigo, None

    elemento = codigo[4:6]

    return codigo, elemento


def tratar_valor_dotacao(valor):
    """Garante que o valor da dotação seja float e não-negativo."""
    if valor is None:
        return None

    try:
        valor = float(valor)
    except (TypeError, ValueError):
        return None

    if valor < 0:
        return None

    return valor


def validar_exercicio_orcamentario(exercicio):
    """
    Valida o exercício orçamentário (ano do orçamento).
    Vem no formato tipo 202600 (ano + 00), então extraímos os 4 primeiros dígitos.
    Considera válido um ano entre 2000 e o ano atual + 1.
    """
    if exercicio is None:
        return None

    exercicio_str = str(int(exercicio)) if isinstance(exercicio, float) else str(exercicio)

    if len(exercicio_str) < 4:
        return None

    ano = exercicio_str[:4]

    if not ano.isdigit():
        return None

    ano_int = int(ano)
    ano_atual = datetime.now().year

    if ano_int < 2000 or ano_int > ano_atual + 1:
        return None

    return ano_int


def classificar_despesa(elemento):
    """
    Classifica o elemento de despesa em uma das 7 categorias principais.
    Se o elemento não estiver entre as 7, retorna 'OUTRA'.
    Se não foi possível identificar o elemento, retorna 'NÃO INFORMADO'.
    """
    if elemento is None:
        return "NÃO INFORMADO"

    return DESPESAS_PRINCIPAIS.get(elemento, "OUTRA")


def padronizar_numero_licitacao(numero):
    """
    Remove espaços e ponto(s) sobrando (ex: no início/fim) do número
    da licitação. Mesma regra usada em limpar_itens.py, pra manter
    consistência entre os dois (é a chave de relacionamento entre eles).
    """
    if not numero:
        return None

    numero = str(numero).strip()
    numero = numero.strip(".")

    return numero if numero else None


def limpar_dotacao(dotacao):
    """
    Aplica toda a limpeza em uma única dotação (dict vindo da ingestão).
    Retorna a dotação limpa, ou None se for inválida e deve ser descartada.
    """
    numero_licitacao = padronizar_numero_licitacao(dotacao.get("numero_licitacao"))
    codigo_elemento, elemento = padronizar_codigo_elemento_despesa(
        dotacao.get("codigo_elemento_despesa")
    )
    valor_dotacao = tratar_valor_dotacao(dotacao.get("valor_dotacao_doc"))
    exercicio = validar_exercicio_orcamentario(dotacao.get("exercicio_orcamento"))

    # campos obrigatórios: sem eles a dotação não tem como ser relacionada nem analisada
    campos_obrigatorios = [numero_licitacao, valor_dotacao, exercicio]

    if any(campo is None for campo in campos_obrigatorios):
        return None

    return {
        "codigo_municipio": dotacao.get("codigo_municipio"),
        "numero_licitacao": numero_licitacao,  # chave de relacionamento com item
        "exercicio_orcamento": exercicio,
        "codigo_elemento_despesa": codigo_elemento,
        "elemento_despesa": elemento,
        "categoria_despesa": classificar_despesa(elemento),
        "valor_dotacao": valor_dotacao,
    }


def _chave_registro_bruto(dotacao):
    """
    Gera uma chave a partir de TODOS os campos do registro bruto,
    pra detectar apenas duplicatas exatas (a mesma linha vinda 2x da API).

    Importante: uma mesma licitação pode ter várias dotações legítimas
    com o mesmo código de elemento de despesa (ex: fontes de recurso
    diferentes, subfunções diferentes), então NÃO usamos só
    (numero_licitacao, codigo_elemento_despesa) como chave de duplicidade.
    """
    return tuple(sorted(dotacao.items()))


def limpar_dotacoes(dotacoes):
    """
    Limpa uma lista de dotações vindas da ingestão.
    Remove inválidas e duplicatas exatas (registro bruto idêntico).
    """
    dotacoes_limpas = []
    registros_brutos_vistos = set()

    for dotacao in dotacoes:
        chave_bruta = _chave_registro_bruto(dotacao)

        if chave_bruta in registros_brutos_vistos:
            continue  # duplicata exata: a mesma linha veio repetida da API

        registros_brutos_vistos.add(chave_bruta)

        dotacao_limpa = limpar_dotacao(dotacao)

        if dotacao_limpa is None:
            continue

        dotacoes_limpas.append(dotacao_limpa)

    return dotacoes_limpas


def diagnosticar_descarte(dotacao):
    """
    Repete as mesmas validações de limpar_dotacao, mas retorna o motivo
    exato pelo qual a dotação seria descartada (ou None se for válida).
    Usado só para diagnóstico/log, não entra no fluxo principal de limpeza.
    """
    numero_licitacao = padronizar_numero_licitacao(dotacao.get("numero_licitacao"))
    codigo_elemento, elemento = padronizar_codigo_elemento_despesa(
        dotacao.get("codigo_elemento_despesa")
    )
    valor_dotacao = tratar_valor_dotacao(dotacao.get("valor_dotacao_doc"))
    exercicio = validar_exercicio_orcamentario(dotacao.get("exercicio_orcamento"))

    if numero_licitacao is None:
        return "numero_licitacao ausente ou vazio"
    if valor_dotacao is None:
        return f"valor_dotacao_doc inválido (recebido: {dotacao.get('valor_dotacao_doc')!r})"
    if exercicio is None:
        return f"exercicio_orcamento inválido (recebido: {dotacao.get('exercicio_orcamento')!r})"

    return None  # válida, quanto às regras de campo (duplicidade é checada à parte)


def limpar_dotacoes_com_diagnostico(dotacoes):
    """
    Igual limpar_dotacoes, mas também retorna uma lista com o motivo de
    descarte de cada dotação removida (inválida ou duplicata exata).

    Retorna: (dotacoes_limpas, motivos_descarte)
    onde motivos_descarte é uma lista de dicts {"dotacao": ..., "motivo": ...}
    """
    dotacoes_limpas = []
    motivos_descarte = []
    registros_brutos_vistos = set()

    for dotacao in dotacoes:
        chave_bruta = _chave_registro_bruto(dotacao)

        if chave_bruta in registros_brutos_vistos:
            motivos_descarte.append(
                {"dotacao": dotacao, "motivo": "duplicata exata (registro bruto idêntico)"}
            )
            continue

        registros_brutos_vistos.add(chave_bruta)

        dotacao_limpa = limpar_dotacao(dotacao)

        if dotacao_limpa is None:
            motivo = diagnosticar_descarte(dotacao)
            motivos_descarte.append({"dotacao": dotacao, "motivo": motivo})
            continue

        dotacoes_limpas.append(dotacao_limpa)

    return dotacoes_limpas, motivos_descarte


if __name__ == "__main__":
    # teste rápido e isolado, sem precisar rodar a ingestão inteira
    dotacoes_exemplo = [
        {
            "codigo_municipio": "010",
            "numero_licitacao": "080101202502",
            "exercicio_orcamento": 202600,
            "codigo_elemento_despesa": "33903900",  # elemento 39 -> Outros Serviços PJ
            "valor_dotacao_doc": 95000.0,
        },
        {
            "codigo_municipio": "010",
            "numero_licitacao": "080101202503",
            "exercicio_orcamento": 202600,
            "codigo_elemento_despesa": "33905200",  # elemento 52 -> Equipamentos
            "valor_dotacao_doc": 12000.0,
        },
        # inválida: exercício fora de faixa razoável
        {
            "codigo_municipio": "010",
            "numero_licitacao": "080101202504",
            "exercicio_orcamento": 190000,
            "codigo_elemento_despesa": "33903000",
            "valor_dotacao_doc": 1000.0,
        },
    ]

    resultado = limpar_dotacoes(dotacoes_exemplo)

    print(f"Dotações recebidas: {len(dotacoes_exemplo)}")
    print(f"Dotações limpas: {len(resultado)}")
    print()
    for dotacao in resultado:
        print(dotacao)

    print("\n--- Diagnóstico de descarte ---")
    _, motivos = limpar_dotacoes_com_diagnostico(dotacoes_exemplo)
    for entrada in motivos:
        print(f"Motivo: {entrada['motivo']} | Dotação: {entrada['dotacao']}")