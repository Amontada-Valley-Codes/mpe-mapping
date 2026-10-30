import { env } from "@/shared/config/env";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { RenewSession } from "@/features/auth/components/RenewSession";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { Brand } from "@/shared/components/Brand";
import type { Role } from "@/shared/types/auth";
import { safeNext } from "@/features/auth/next-path";
export const metadata = { title: "Entrar" };
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ perfil?: string; next?: string }>;
}) {
  const { perfil, next: nextParam } = await searchParams;
  const next = safeNext(nextParam) ?? undefined;
  const canRenew = !env.USE_MOCK_AUTH && (await cookies()).has("refresh_token");
  const role: Role =
    perfil === "gestor" || perfil === "admin" ? perfil : "empresa";
  return (
    <div className="grid min-h-screen bg-white text-ink lg:h-screen lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-ink lg:block">
        <Image
          src="/images/atlas-generated/empreendedora-hero.png"
          alt=""
          fill
          priority
          sizes="50vw"
          className="object-cover object-[80%_center]"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,30,45,0.25)_0%,rgba(0,30,45,0.92)_72%)]"
        />
        <div className="relative flex h-full flex-col justify-between p-[clamp(28px,4vw,64px)] text-white">
          <Brand dark className="h-8" />
          <div className="flex max-w-[460px] flex-col gap-4">
            <p className="text-sm font-bold tracking-[0.16em] text-[#91b9e7]">
              INTELIGÊNCIA PARA IR ALÉM
            </p>
            <p className="text-[clamp(34px,3.4vw,50px)] leading-[1.1] font-bold tracking-[-0.03em]">
              Novas perspectivas.
              <br />
              Oportunidades reais.
            </p>
            <p className="text-lg leading-relaxed text-[#d0dce7]">
              Um ponto de encontro entre o seu negócio e o mercado público.
            </p>
          </div>
        </div>
      </aside>

      <main className="flex min-h-screen flex-col px-[clamp(16px,3vw,40px)] py-4 lg:h-screen lg:min-h-0 lg:overflow-y-auto">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold hover:text-[#0b4fb3]"
          >
            <ArrowLeft size={16} aria-hidden />
            Início
          </Link>
          <Brand className="h-7 lg:hidden" />
        </div>
        <div className="m-auto w-full max-w-[440px] py-3">
          <LoginForm initialRole={role} next={next} />
          {canRenew && <RenewSession />}
        </div>
        <p className="text-center text-sm text-[#3d5466]">
          Fonte dos dados: TCE-CE e PNCP
        </p>
      </main>
    </div>
  );
}
