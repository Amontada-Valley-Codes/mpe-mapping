import { redirect } from "next/navigation";
// Documentos são conferidos no cadastro; não há mais tela própria.
export default function Page() {
  redirect("/empresa/perfil");
}
