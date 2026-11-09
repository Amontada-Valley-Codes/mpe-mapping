from fastapi import APIRouter, HTTPException, Query

from app.service.fluxo_ingestao import fluxo_ingestao


ingestao_router = APIRouter(
    prefix="/ingestao",
    tags=["Ingestão"],
)


@ingestao_router.post(
    "",
    summary="Carregar meses de despesa no banco",
    description=(
        "Para cada município e mês do período: coleta no TCE-CE e no OpenCNPJ, limpa, valida e grava no banco "
        "numa única transação. Depois da carga atualiza os agregados e limpa o cache da API.\n\n"
        "- Mês já concluído é **ignorado** (a resposta conta em `etapas_ignoradas`).\n"
        "- Mês reprovado na validação (ex.: pagamento sem empenho) **não grava dados**: entra em `falhas`, "
        "e o relatório fica em `relatorios_limpeza` (visível em `/analise/diagnostico`).\n"
        "- **A chamada é síncrona e demorada** (minutos por município). Sem `codigo_municipio`, roda os 184 municípios.\n"
        "- O OpenCNPJ limita as consultas por IP (HTTP 429). Quando isso acontece a ingestão espera o tempo "
        "pedido por ele, que pode passar de 40 minutos. Prefira poucos municípios por vez.\n"
        "- Se o OpenCNPJ bloquear as consultas (HTTP 403, desafio anti-bot do Cloudflare), a ingestão **para na "
        "hora**: o mês em curso entra em `falhas`, os seguintes não são tentados e `interrompida` traz o motivo. "
        "Espere o bloqueio passar e rode de novo; meses já concluídos são ignorados (a não ser que "
        "`forcar_reprocessamento=true`).\n\n"
        "Não é uma rota do painel: é operação administrativa."
    ),
)
def iniciar_ingestao(
    codigo_municipio: list[str] | None = Query(default=None, description="Código TCE do município (repita para vários). Sem ele: todos."),
    data_inicio: str = Query("20260101", description="Início do período, `AAAAMMDD`. Cada mês do período é uma etapa."),
    data_fim: str = Query("20260131", description="Fim do período, `AAAAMMDD`."),
    forcar_reprocessamento: bool = Query(
        False, description="Rebaixa e regrava mesmo mês já concluído, sobrescrevendo só o que mudou."),
):
    try:
        return fluxo_ingestao(
            municipios=codigo_municipio,
            data_inicial=data_inicio,
            data_final=data_fim,
            forcar_reprocessamento=forcar_reprocessamento,
        )

    except ValueError as erro:
        raise HTTPException(
            status_code=400,
            detail=str(erro),
        ) from erro

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Erro interno durante a execução da ingestão.",
        ) from None
