import Link from "next/link";
import { redirect } from "next/navigation";
import { Header } from "@/features/marketing/components/Header";
import { Footer } from "@/features/marketing/components/Footer";
import { AssinarPlano } from "@/features/assinatura/components/Assinar";
import { getSession } from "@/features/auth/server/session";
import { readPublicPlans } from "@/features/planos/public";
import { PLANS } from "@/shared/config/product";
import { ROLE_HOME } from "@/shared/config/routes";

export const metadata = { title: "Assinar o Gestor Público" };

export default async function Page() {
  const user = await getSession();
  if (!user) redirect("/login?next=/assinar");
  // Quem já é Gestor (ou admin) não precisa assinar.
  if (user.role === "gestor" || user.role === "admin")
    redirect(ROLE_HOME[user.role]);

  const preco =
    (await readPublicPlans()).find((p) => p.codigo === "GESTOR")?.precoMensal ??
    PLANS.find((p) => p.role === "gestor")!.monthlyPrice;

  return (
    <>
      <Header solid user={user} />
      <main className="min-h-[70vh] bg-canvas text-ink">
        <div className="mx-auto flex max-w-[620px] flex-col px-5 pt-32 pb-20 md:px-8">
          {user.role === "cadastrado" ? (
            <AssinarPlano
              rotulo="PLANO GESTOR PÚBLICO"
              titulo="Todos os municípios e as análises completas"
              descricao={`Sua conta continua a mesma.${user.municipioNome ? ` ${user.municipioNome} segue como o seu município principal.` : ""}`}
              preco={preco}
              beneficios={[
                "Todos os municípios",
                ...PLANS.find((p) => p.role === "gestor")!.benefits,
                "Relatórios em PDF e CSV",
              ]}
            />
          ) : (
            <div className="flex flex-col items-start gap-3">
              <h1 className="text-[28px] leading-tight font-extrabold">
                O Gestor Público é para contas do poder público
              </h1>
              <p className="text-[17px] text-ink-2">
                Sua conta é de empresa. Para acompanhar um município, crie uma
                conta grátis com outro e-mail.
              </p>
              <Link href={ROLE_HOME[user.role]} className="ds-btn ds-btn-outline">
                Voltar ao meu painel
              </Link>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
