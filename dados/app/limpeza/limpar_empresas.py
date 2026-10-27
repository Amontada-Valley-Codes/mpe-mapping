"""Limpeza cadastral sem excluir credores com consulta pendente."""

from .diagnostico import Diagnostico
from .normalizacao import (
    booleano_cadastral,
    cnpj,
    data,
    texto,
)


PORTES = {
    "ME": "ME",
    "MICROEMPRESA": "ME",
    "MICROEMPRESA (ME)": "ME",
    "01": "ME",
    "1": "ME",
    "EPP": "EPP",
    "EMPRESA DE PEQUENO PORTE": "EPP",
    "EMPRESA DE PEQUENO PORTE (EPP)": "EPP",
    "03": "EPP",
    "3": "EPP",
    "DEMAIS": "DEMAIS",
    "05": "DEMAIS",
    "5": "DEMAIS",
}


def padronizar_porte(valor):
    """Reconhece portes explícitos sem presumir classificação."""
    try:
        porte = (texto(valor) or "").upper()

        return PORTES.get(
            porte,
            "NÃO INFORMADO",
        )

    except ValueError:
        return "NÃO INFORMADO"


def classificar_mpe(
    porte,
    opcao_mei,
    *,
    status_consulta="sucesso",
):
    """Classifica pelo cadastro, sem usar nome empresarial ou Simples."""
    if status_consulta != "sucesso":
        return "NÃO INFORMADO"

    if (
        porte in ("ME", "EPP")
        or booleano_cadastral(opcao_mei) is True
    ):
        return "MPE"

    if porte == "DEMAIS":
        return "OUTROS"

    return "NÃO INFORMADO"


def limpar_empresas(
    registros,
    diagnostico=None,
):
    """Normaliza empresas, preservando consultas pendentes.

    As representações de MEI reconhecidas precisam ser
    conferidas com uma amostra real antes do aceite final.
    """
    diagnostico = (
        diagnostico
        if diagnostico is not None
        else Diagnostico()
    )

    limpos = []

    for indice, registro in enumerate(registros):
        try:
            novo = {
                campo: valor
                for campo, valor in registro.items()
                if campo != "indices_empenhos"
            }

            novo["cnpj"] = cnpj(
                registro.get("cnpj")
            )

            novo["status_consulta"] = (
                texto(registro.get("status_consulta"))
                or "não_informado"
            ).lower()

            sucesso = (
                novo["status_consulta"] == "sucesso"
            )

            novo["porte_empresa"] = (
                padronizar_porte(
                    registro.get("porte_empresa")
                )
                if sucesso
                else "NÃO INFORMADO"
            )

            for campo in (
                "opcao_mei",
                "opcao_simples",
            ):
                novo[campo] = (
                    booleano_cadastral(
                        registro.get(campo)
                    )
                    if sucesso
                    else None
                )

                if (
                    sucesso
                    and registro.get(campo) not in (None, "")
                    and novo[campo] is None
                ):
                    diagnostico.adicionar(
                        "empresas",
                        indice,
                        "formato_cadastral_desconhecido",
                        campo=campo,
                    )

            novo["classificacao_mpe"] = classificar_mpe(
                novo["porte_empresa"],
                novo["opcao_mei"],
                status_consulta=novo["status_consulta"],
            )

            for campo in (
                "razao_social",
                "nome_fantasia",
                "municipio",
                "uf",
                "erro_consulta",
            ):
                novo[campo] = texto(
                    registro.get(campo)
                )

            if novo["uf"]:
                novo["uf"] = novo["uf"].upper()

                if (
                    len(novo["uf"]) != 2
                    or not novo["uf"].isascii()
                    or not novo["uf"].isalpha()
                ):
                    diagnostico.adicionar(
                        "empresas",
                        indice,
                        "uf_invalida",
                        campo="uf",
                    )

                    novo["uf"] = None

            for campo in (
                "natureza_juridica",
                "cnae_principal",
                "consultado_em",
                "data_inicio_atividade",
                "referencia_base_cadastral",
                "fonte_cadastral",
            ):
                novo.setdefault(campo, None)

            if novo["data_inicio_atividade"] not in (
                None,
                "",
            ):
                try:
                    novo["data_inicio_atividade"] = data(
                        novo["data_inicio_atividade"]
                    )

                except ValueError:
                    diagnostico.adicionar(
                        "empresas",
                        indice,
                        "data_cadastral_invalida",
                        campo="data_inicio_atividade",
                    )

                    novo["data_inicio_atividade"] = None

            else:
                novo["data_inicio_atividade"] = None

            if novo["classificacao_mpe"] == "NÃO INFORMADO":
                diagnostico.adicionar(
                    "empresas",
                    indice,
                    "classificacao_nao_informada",
                    cnpj=novo["cnpj"],
                )

            if (
                novo["porte_empresa"] == "DEMAIS"
                and novo["opcao_mei"] is True
            ):
                diagnostico.adicionar(
                    "empresas",
                    indice,
                    "porte_e_mei_conflitantes",
                    bloqueante=True,
                    cnpj=novo["cnpj"],
                )

            limpos.append(novo)

        except (ValueError, TypeError) as erro:
            diagnostico.adicionar(
                "empresas",
                indice,
                "registro_rejeitado",
                bloqueante=True,
                erro=str(erro),
            )

    return diagnostico.unicos(
        limpos,
        lambda registro: registro["cnpj"],
        "empresas",
    )


def limpar_pendencias(
    registros,
    empresas,
    diagnostico=None,
):
    """Organiza pendências por CNPJ e completa consultas sem sucesso."""
    diagnostico = (
        diagnostico
        if diagnostico is not None
        else Diagnostico()
    )

    por_cnpj = {}

    for indice, registro in enumerate(registros):
        try:
            novo = {
                campo: valor
                for campo, valor in registro.items()
                if campo != "indices_empenhos"
            }

            novo["cnpj"] = cnpj(
                registro.get("cnpj")
            )

            documento = novo["cnpj"]

            if (
                documento in por_cnpj
                and por_cnpj[documento] != novo
            ):
                diagnostico.adicionar(
                    "pendencias",
                    indice,
                    "pendencias_conflitantes",
                    bloqueante=True,
                )

            por_cnpj[documento] = novo

        except (ValueError, TypeError) as erro:
            diagnostico.adicionar(
                "pendencias",
                indice,
                "registro_rejeitado",
                bloqueante=True,
                erro=str(erro),
            )

    for empresa in empresas:
        if empresa["status_consulta"] != "sucesso":
            pendencia = por_cnpj.setdefault(
                empresa["cnpj"],
                {
                    "cnpj": empresa["cnpj"],
                    "motivo": "consulta_cadastral_sem_sucesso",
                    "status_consulta": empresa["status_consulta"],
                    "erro_consulta": empresa.get(
                        "erro_consulta"
                    ),
                },
            )

            pendencia.setdefault(
                "consultado_em",
                empresa.get("consultado_em"),
            )

    return list(por_cnpj.values())