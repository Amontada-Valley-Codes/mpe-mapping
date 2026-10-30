import { Hourglass } from "lucide-react";
import type { SizeRecord } from "../public-contracts";
import { knownSizeShare } from "../sizes";

const pct = (v: number) =>
  `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

/**
 * No lugar da divisão por porte quando quase nenhuma empresa tem o porte
 * conhecido: mostrar "ME 0%" passaria a ideia de que as MPEs não venderam nada.
 */
export function SizeUnknownNote({
  rows,
  compact = false,
}: {
  rows: SizeRecord[] | undefined;
  compact?: boolean;
}) {
  const known = knownSizeShare(rows);
  return (
    <div
      role="note"
      className={`flex gap-3 rounded-xl bg-[#f6f9fb] text-[15px] ${compact ? "p-3.5" : "p-5"}`}
    >
      <Hourglass size={20} aria-hidden className="mt-0.5 shrink-0 text-[#3d5466]" />
      <div>
        <p className="font-semibold">Porte das empresas ainda em consulta</p>
        <p className="mt-1 text-muted-foreground">
          {known === null || known === 0
            ? "Nenhuma empresa deste período tem o porte conhecido ainda."
            : `Só ${pct(known)} do valor tem o porte da empresa conhecido.`}{" "}
          A divisão entre ME, EPP e demais aparece quando a consulta ao cadastro
          das empresas terminar. Os valores totais já estão certos.
        </p>
      </div>
    </div>
  );
}
