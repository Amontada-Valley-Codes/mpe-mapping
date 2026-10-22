import Link from "next/link";
import {
  StatePage,
  stateBtn,
  stateBtnOutline,
} from "@/shared/components/StatePage";

export default function NotFound() {
  return (
    <StatePage
      kicker="ERRO 404"
      title="Não encontramos esta página."
      text="O endereço pode ter mudado ou ter sido digitado com algum erro."
    >
      <Link href="/" className={stateBtn}>
        Voltar ao início
      </Link>
      <Link href="/poder-publico" className={stateBtnOutline}>
        Ver dados públicos
      </Link>
    </StatePage>
  );
}
