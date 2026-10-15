"use client";

// Gráfico de linhas do modelo v2 (LineChartV2): um ponto por ano e legenda
// acima. Ano sem dado interrompe a linha em vez de cair para zero.
// Regras para o texto não se atropelar:
// - até 3 anos, o valor aparece em todos os pontos; com mais, só no primeiro
//   e no último (os demais ficam no "title" do ponto, ao passar o mouse);
// - no mesmo ano, o valor mais alto vai acima do ponto e os outros abaixo;
// - há um respiro abaixo do zero, para o rótulo de baixo não cair nos anos.

export type LineSeries = {
  name: string;
  values: (number | null)[];
  color: string;
  dashed?: boolean;
};

const PAD = 30; // px de respiro abaixo do zero

function niceMax(value: number, capAt100: boolean) {
  if (value <= 0) return 10;
  const step =
    value <= 10 ? 2 : value <= 50 ? 10 : value <= 100 ? 20 : 10 ** Math.floor(Math.log10(value));
  const nice = Math.ceil((value * 1.15) / step) * step;
  return capAt100 ? Math.min(nice, 100) : nice;
}

export function LineChart({
  labels,
  series,
  format,
  tickFormat = format,
  height = 220,
  label,
  note,
  percent = false,
}: {
  labels: string[];
  series: LineSeries[];
  format: (v: number) => string;
  tickFormat?: (v: number) => string;
  height?: number;
  /** Resumo em texto para leitores de tela. */
  label: string;
  /** Observação curta abaixo do eixo (ex.: ano em andamento). */
  note?: string;
  /** Valores em %: o eixo não passa de 100. */
  percent?: boolean;
}) {
  const n = labels.length;
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const max = niceMax(Math.max(0, ...all), percent);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => max * f);
  const total = height + PAD;
  const X = (i: number) => (n === 1 ? 50 : 4 + (i * 92) / (n - 1));
  // Posição vertical em % da área (0 fica PAD px acima da borda de baixo).
  const Y = (v: number) => (1 - v / max) * (height / total) * 100;
  const labelled = (i: number) => n <= 3 || i === 0 || i === n - 1;

  const segments = (values: (number | null)[]) => {
    const out: string[] = [];
    let current: string[] = [];
    values.forEach((v, i) => {
      if (v === null) {
        if (current.length) out.push(current.join(" "));
        current = [];
      } else current.push(`${X(i)},${Y(v)}`);
    });
    if (current.length) out.push(current.join(" "));
    return out;
  };

  return (
    <figure role="img" aria-label={label} className="m-0 flex flex-col gap-3 tabular-nums">
      {series.length > 1 && (
        <div aria-hidden className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-[#22394a]">
          {series.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-2">
              <span
                className="inline-block w-[22px]"
                style={{ borderTop: `3px ${s.dashed ? "dashed" : "solid"} ${s.color}` }}
              />
              {s.name}
            </span>
          ))}
        </div>
      )}
      <div aria-hidden className="grid grid-cols-[44px_minmax(0,1fr)] gap-x-2">
        <div className="relative" style={{ height: total }}>
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-0 translate-y-1/2 text-sm whitespace-nowrap text-muted-foreground"
              style={{ bottom: PAD + (t / max) * height }}
            >
              {tickFormat(t)}
            </span>
          ))}
        </div>
        <div className="relative" style={{ height: total }}>
          {ticks.map((t, i) => (
            <div
              key={t}
              className={`absolute right-0 left-0 border-t ${i === 0 ? "border-[#b9c7d4]" : "border-[#e6ecf2]"}`}
              style={{ bottom: PAD + (t / max) * height }}
            />
          ))}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full overflow-visible"
          >
            {series.map((s) => (
              <g key={s.name}>
                {segments(s.values).map((pts) => (
                  <polyline
                    key={pts}
                    points={pts}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={3}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    strokeDasharray={s.dashed ? "6 6" : undefined}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                <path
                  d={s.values
                    .map((v, i) => (v === null ? "" : `M${X(i)} ${Y(v)}l0 0`))
                    .join(" ")}
                  stroke={s.color}
                  strokeWidth={10}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            ))}
          </svg>
          {series.map((s) =>
            s.values.map((v, i) => {
              if (v === null) return null;
              const others = series
                .map((o) => o.values[i])
                .filter((o): o is number => o !== null);
              const above = v >= Math.max(...others);
              const dx =
                n > 1 && i === 0 ? "-15%" : n > 1 && i === n - 1 ? "-85%" : "-50%";
              return (
                <span key={`${s.name}-${i}`}>
                  {/* Área de toque/mouse do ponto, com o valor no title. */}
                  <span
                    title={`${s.name}, ${labels[i]}: ${format(v)}`}
                    className="absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{ left: `${X(i)}%`, top: `${Y(v)}%` }}
                  />
                  {labelled(i) && (
                    <span
                      className="pointer-events-none absolute rounded bg-white/85 px-1 text-sm font-bold whitespace-nowrap"
                      style={{
                        left: `${X(i)}%`,
                        top: `${Y(v)}%`,
                        color: s.color,
                        transform: `translate(${dx}, ${above ? "-150%" : "50%"})`,
                      }}
                    >
                      {format(v)}
                    </span>
                  )}
                </span>
              );
            }),
          )}
        </div>
        <div />
        <div className="relative h-6">
          {labels.map((l, i) => (
            <span
              key={l}
              className="absolute top-0.5 -translate-x-1/2 text-sm font-semibold whitespace-nowrap text-muted-foreground"
              style={{ left: `${X(i)}%` }}
            >
              {l}
            </span>
          ))}
        </div>
      </div>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
    </figure>
  );
}
