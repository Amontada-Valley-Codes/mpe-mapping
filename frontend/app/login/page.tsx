import {
  BarChart3,
  Building2,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { LoginForm } from "@/features/auth/components/login-form";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

const benefits = [
  {
    icon: Building2,
    text: "Encontre micro e pequenas empresas.",
  },
  {
    icon: MapPin,
    text: "Visualize empresas aprovadas no mapa.",
  },
  {
    icon: BarChart3,
    text: "Analise indicadores e oportunidades.",
  },
];

export default function LoginPage() {
  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-2">
      <section className="hidden border-r bg-[#070d19] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Link href="/" aria-label="Voltar para a página inicial">
          <Image
            src="/fundoescuro.svg"
            alt="Atlas"
            width={140}
            height={48}
            priority
            className="h-11 w-auto"
          />
        </Link>

        <div className="max-w-xl">
          <p className="mb-4 text-sm font-medium uppercase tracking-[0.2em] text-[#3189ff]">
            Inteligência para pequenos negócios
          </p>

          <h1 className="text-4xl font-semibold leading-tight">
            Dados que conectam empresas a novas oportunidades.
          </h1>

          <p className="mt-5 max-w-lg leading-7 text-slate-400">
            Acesse o Atlas para cadastrar, localizar e analisar micro e
            pequenas empresas de forma segura.
          </p>

          <div className="mt-10 space-y-5">
            {benefits.map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-lg bg-[#1677ff]/15 text-[#3189ff]">
                  <Icon className="size-5" />
                </div>

                <span className="text-sm text-slate-300">{text}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-slate-500">
          © 2026 Atlas MPE
        </p>
      </section>

      <section className="relative flex items-center justify-center px-5 py-12 sm:px-8">
        <div className="absolute left-5 top-6 lg:hidden">
          <Link href="/" aria-label="Voltar para a página inicial">
            <Image
              src="/fundoescuro.svg"
              alt="Atlas"
              width={110}
              height={38}
              priority
              className="h-9 w-auto"
            />
          </Link>
        </div>

        <Card className="w-full max-w-md border-border/70 shadow-xl">
          <CardHeader className="space-y-4">
            <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ShieldCheck className="size-5" />
            </div>

            <div>
              <h2 className="text-2xl font-semibold tracking-tight">
                Acessar sua conta
              </h2>

              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Informe seu e-mail e sua senha para entrar no Atlas.
              </p>
            </div>
          </CardHeader>

          <CardContent>
            <LoginForm />

            <p className="mt-6 text-center text-sm text-muted-foreground">
              Sua empresa ainda não possui cadastro?{" "}
              <Link
                href="/cadastro"
                className="font-medium text-primary hover:underline"
              >
                Cadastrar empresa
              </Link>
            </p>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}