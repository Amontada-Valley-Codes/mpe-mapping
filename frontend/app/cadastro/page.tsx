import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { RegistrationFlow } from "@/features/registration/components/registration-flow";

export default function CadastroPage() {
  return (
    <main className="min-h-screen bg-muted/30">
      <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 py-6 md:px-6 md:py-10">
        <header className="mb-8 flex items-center justify-between gap-4">
          <Link href="/" aria-label="Ir para a página inicial">
            <Image
              src="/fundoescuro.svg"
              alt="Atlas MPE"
              width={120}
              height={40}
              priority
              className="h-10 w-auto"
            />
          </Link>

          <Link
            href="/login"
            className={buttonVariants({
              variant: "ghost",
            })}
          >
            <ArrowLeft className="size-4" />
            Já possuo acesso
          </Link>
        </header>

        <section className="mx-auto w-full max-w-4xl space-y-6">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
              Cadastro de empresa assinante
            </h1>

            <p className="max-w-2xl text-sm leading-6 text-muted-foreground md:text-base">
              Informe os dados e documentos necessários para solicitar acesso ao
              módulo de oportunidades do Atlas.
            </p>
            <p className="text-sm text-muted-foreground">
              Deseja apenas consultar indicadores?{" "}
              <Link
                href="/dashboard"
                className="font-medium text-primary hover:underline"
              >
                Acesse gratuitamente, sem cadastro.
              </Link>
            </p>
          </div>

          <RegistrationFlow />
        </section>
      </div>
    </main>
  );
}
