import { env } from "@/shared/config/env";
import { cookies } from "next/headers";
import { RenewSession } from "@/features/auth/components/RenewSession";
import Image from "next/image";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { Brand } from "@/shared/components/Brand";
import type { Role } from "@/shared/types/auth";
export const metadata = { title: "Entrar" };
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ perfil?: string }>;
}) {
  const { perfil } = await searchParams;
  const canRenew = !env.USE_MOCK_AUTH && (await cookies()).has("refresh_token");
  const role: Role =
    perfil === "gestor" || perfil === "admin" ? perfil : "empresa";
  return (
    <main className="auth-layout">
      <div className="auth-photo">
        <Image
          src="/images/atlas-generated/empreendedora-hero.png"
          alt="Empreendedora explorando novas possibilidades"
          fill
          priority
          className="object-cover object-[100%_center]"
          sizes="50vw"
        />
        <div className="auth-quote">
          <p className="eyebrow text-blue-300!">INTELIGÊNCIA PARA IR ALÉM</p>
          <h2 className="text-4xl leading-tight tracking-tight">
            Novas perspectivas.
            <br />
            Oportunidades reais.
          </h2>
          <p className="mt-5 max-w-sm text-sm leading-7 text-white/60">
            Um ponto de encontro entre o seu negócio e o mercado público.
          </p>
        </div>
      </div>
      <div className="auth-main">
        <div className="auth-top">
          <Brand />
        </div>
        <LoginForm initialRole={role} />
        {canRenew && <RenewSession />}
        <p className="mt-12 text-[10px] text-slate-400">
          Atlas · Empresas, dados e decisões conectadas.
        </p>
      </div>
    </main>
  );
}
