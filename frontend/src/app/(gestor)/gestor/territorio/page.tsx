import { redirect } from "next/navigation";
// A distribuição territorial saiu do Gestor; quem tinha o link vai para a comparação.
export default function Page() {
  redirect("/gestor/comparar");
}
