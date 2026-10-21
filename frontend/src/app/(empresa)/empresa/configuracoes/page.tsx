import { redirect } from "next/navigation";
// Perfil e preferências ficam numa tela só.
export default function Page() {
  redirect("/empresa/perfil");
}
