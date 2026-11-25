import { CheckCircle2, Circle } from "lucide-react";
import { REQUISITOS_SENHA } from "@/shared/lib/senha";

/** Lista dos requisitos da senha; cada item fica verde quando é atendido. */
export function RequisitosSenha({ id, senha }: { id: string; senha: string }) {
  return (
    <ul id={id} aria-label="A senha precisa ter" className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
      {REQUISITOS_SENHA.map((r) => {
        const ok = r.ok(senha);
        return (
          <li
            key={r.rotulo}
            className={`flex items-center gap-1.5 ${ok ? "font-semibold text-success" : "text-ink-3"}`}
          >
            {ok ? (
              <CheckCircle2 size={15} aria-hidden className="shrink-0" />
            ) : (
              <Circle size={15} aria-hidden className="shrink-0" />
            )}
            {r.rotulo}
            <span className="sr-only">{ok ? " (feito)" : " (falta)"}</span>
          </li>
        );
      })}
    </ul>
  );
}
