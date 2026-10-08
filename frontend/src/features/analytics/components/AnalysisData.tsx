import type { DataValue } from "../extended-contracts";
const labels: Record<string, string> = {
  municipio: "Município",
  uf: "UF",
  mpe_anual: "MPE anual",
  diagnostico: "Diagnóstico",
  quantidade_empresas: "Empresas",
  percentual_itens: "Participação dos itens (%)",
  total_origem: "Total da origem (R$)",
  percentual_dentro_origem: "Participação na origem (%)",
  itens_total: "Total de itens",
  itens_mpe: "Itens MPE",
  percentual_financeiro_mpe: "Participação financeira MPE (%)",
  percentual_itens_mpe: "Participação dos itens MPE (%)",
  variacao_pp_financeiro: "Variação financeira (p.p.)",
  variacao_pp_itens: "Variação dos itens (p.p.)",
  codigo_natureza: "Código da natureza",
  descricao_natureza: "Natureza da despesa",
  quantidade_dotacoes: "Dotações",
  percentual_total: "Participação no total (%)",
  valor_total: "Valor total (R$)",
  quantidade_itens: "Itens",
  quantidade_licitacoes: "Licitações",
  percentual_financeiro: "Participação financeira (%)",
  tipo_empresa: "Porte",
  ano: "Ano",
  mes: "Mês",
  origem: "Origem",
  natureza: "Natureza",
  codigo_municipio: "Código do município",
  valor_mpe: "Valor MPE (R$)",
  percentual_mpe: "Participação MPE (%)",
};
export function fieldLabel(key: string) {
  return (
    labels[key] ??
    key.replaceAll("_", " ").replace(/^./, (s) => s.toUpperCase())
  );
}
export function displayValue(value: DataValue | undefined, key = "") {
  if (value === null || value === undefined) return "Não informado";
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (key === "ano" && typeof value === "number") return String(value);
  if (typeof value === "number")
    return value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  return String(value);
}
const isObject = (v: DataValue): v is Record<string, DataValue> =>
  v !== null && typeof v === "object" && !Array.isArray(v);
export function AnalysisData({ value }: { value: DataValue }) {
  if (
    value === null ||
    (typeof value === "object" && Object.keys(value).length === 0)
  )
    return (
      <p className="py-6 text-sm text-slate-500">
        Nenhum dado disponível para este recorte.
      </p>
    );
  if (Array.isArray(value)) {
    if (
      value.every(isObject) &&
      value.every((row) =>
        Object.values(row).every((v) => v === null || typeof v !== "object"),
      )
    ) {
      const keys = [...new Set(value.flatMap((row) => Object.keys(row)))];
      return (
        <div
          className="max-h-[460px] overflow-auto"
          tabIndex={0}
          aria-label="Tabela de dados"
        >
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50">
              <tr>
                {keys.map((k) => (
                  <th key={k} className="whitespace-nowrap p-3 font-medium">
                    {fieldLabel(k)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {value.map((row, i) => (
                <tr key={i} className="border-t border-slate-100">
                  {keys.map((k) => (
                    <td key={k} className="min-w-28 p-3">
                      {displayValue(row[k], k)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    return (
      <div className="space-y-4">
        {value.map((item, i) => (
          <AnalysisData key={i} value={item} />
        ))}
      </div>
    );
  }
  if (isObject(value)) {
    const entries = Object.entries(value);
    const simple = entries.filter(
      ([, v]) => v === null || typeof v !== "object",
    );
    const nested = entries.filter(
      ([, v]) => v !== null && typeof v === "object",
    );
    return (
      <div className="space-y-5">
        {simple.length > 0 && (
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {simple.map(([key, v]) => (
              <div
                key={key}
                className="border border-slate-200 bg-slate-50/50 p-4"
              >
                <dt className="text-xs text-slate-500">{fieldLabel(key)}</dt>
                <dd className="mt-2 break-words text-lg font-medium tabular-nums">
                  {displayValue(v, key)}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {nested.map(([key, v]) => (
          <section key={key} className="min-w-0 border-t border-slate-200 pt-3">
            <h3 className="text-sm font-medium text-slate-700">
              {fieldLabel(key)}
            </h3>
            <div className="mt-4">
              <AnalysisData value={v} />
            </div>
          </section>
        ))}
      </div>
    );
  }
  return <p className="text-sm">{displayValue(value)}</p>;
}
