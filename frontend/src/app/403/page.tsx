import Link from "next/link";
import {
  StatePage,
  stateBtn,
  stateBtnOutline,
} from "@/shared/components/StatePage";

export default function Page() {
  return (
    <StatePage
      kicker="ACESSO RESTRITO"
      title="Esta área é de outro tipo de conta."
      text="Você entrou com uma conta que não tem acesso a esta página. Volte para a sua área ou entre com outra conta."
    >
      <Link href="/dashboard" className={stateBtn}>
        Voltar à minha área
      </Link>
      <Link href="/login" className={stateBtnOutline}>
        Entrar com outra conta
      </Link>
    </StatePage>
  );
}
