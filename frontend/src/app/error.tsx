"use client";
import Link from "next/link";
import {
  StatePage,
  stateBtn,
  stateBtnOutline,
} from "@/shared/components/StatePage";

export default function ErrorPage({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <StatePage
      kicker="ALGO DEU ERRADO"
      title="Não foi possível abrir esta página."
      text="Tente de novo em alguns segundos. Se continuar, a fonte de dados pode estar iniciando ou fora do ar por um momento."
    >
      <button type="button" onClick={reset} className={stateBtn}>
        Tentar de novo
      </button>
      <Link href="/" className={stateBtnOutline}>
        Voltar ao início
      </Link>
    </StatePage>
  );
}
