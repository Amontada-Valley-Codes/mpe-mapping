interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
}

export function StatCard({ label, value, hint }: StatCardProps) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-line bg-white p-6">
      <p className="text-[15px] font-semibold text-muted-foreground">{label}</p>
      <p className="ds-display text-[32px] leading-tight font-semibold text-foreground tabular-nums">
        {value}
      </p>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}
