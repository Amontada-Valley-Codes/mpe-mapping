"use client";
import { useQuery } from "@tanstack/react-query";
import { Panel } from "@/features/analytics/components/gestor/ui";
import { getPainelLicitacoes } from "../painel";

const compacto = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});
const inteiro = new Intl.NumberFormat("pt-BR");
const dinheiro = (v: number | null) => (v === null ? "—" : compacto.format(v));

function Indicador({ rotulo, valor, nota }: { rotulo: string; valor: string; nota: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-line bg-white p-4">
      <dt className="text-[15px] text-muted-foreground">{rotulo}</dt>
      <dd className="text-[28px] leading-tight font-extrabold tabular-nums">{valor}</dd>
      <dd className="text-sm text-muted-foreground">{nota}</dd>
    </div>
  );
}

/** Panorama das licitações do PNCP: KPIs e modalidades (rotas /dashboard/pncp/*). */
export function PainelLicitacoes() {
  const q = useQuery({
    queryKey: ["painel-licitacoes"],
    queryFn: () => getPainelLicitacoes(),
    // O serviço de dados atualiza o PNCP uma vez por dia.
    staleTime: 30 * 60_000,
  });

  if (q.isPending)
    return (
      <div role="status" aria-label="Carregando o panorama das licitações" className="h-40 animate-pulse rounded-2xl bg-white" />
    );
  if (q.isError)
    return (
      <div role="alert" className="rounded-2xl border border-line bg-white p-6 text-[15px]">
        <p className="font-semibold">Não foi possível carregar o panorama das licitações.</p>
        <button type="button" className="ds-btn ds-btn-outline mt-4" onClick={() => void q.refetch()}>
          Tentar novamente
        </button>
      </div>
    );

  const p = q.data;
  const maior = Math.max(1, ...p.modalidades.map((m) => m.quantidade));
  return (
    <Panel
      id="t-panorama"
      title="Panorama das licitações"
      description={`Tudo o que foi publicado no PNCP nos últimos ${p.dias} dias, de todas as modalidades (inclusive contratação direta, que não entra em Oportunidades)`}
    >
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador rotulo="Licitações" valor={inteiro.format(p.total)} nota={`${dinheiro(p.valorEstimado)} estimados`} />
        <Indicador
          rotulo="Até R$ 80 mil"
          valor={p.ateOitentaMil === null ? "—" : `${p.ateOitentaMil.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`}
          nota="Faixa exclusiva para ME e EPP"
        />
        <Indicador rotulo="Valor médio" valor={dinheiro(p.ticketMedio)} nota="Estimado por licitação" />
        <Indicador
          rotulo="Prazo para proposta"
          valor={p.prazoMedioPropostaDias === null ? "—" : `${Math.round(p.prazoMedioPropostaDias)} dias`}
          nota="Em média, da publicação à abertura"
        />
      </dl>
      {p.modalidades.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-3 text-[17px] font-bold">Modalidades mais usadas</h3>
          <ul className="flex flex-col gap-3">
            {p.modalidades.map((m) => (
              <li key={m.nome} className="grid gap-1.5">
                <span className="flex justify-between gap-3 text-[15px]">
                  <span className="font-semibold">{m.nome}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {inteiro.format(m.quantidade)} · {dinheiro(m.valor)}
                  </span>
                </span>
                <span aria-hidden className="h-2 overflow-hidden rounded-full bg-canvas">
                  <span className="block h-full rounded-full bg-ink" style={{ width: `${(m.quantidade / maior) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}
