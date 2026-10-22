import { redirect } from "next/navigation";

// O administrador não tem tela de perfil; o menu do perfil só tem "Sair".
export default function Page() {
  redirect("/admin/dashboard");
}
