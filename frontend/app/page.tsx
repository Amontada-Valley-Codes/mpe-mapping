import {
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  Database,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";

import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { AnaliticoLanding } from "@/features/analytics/components/landing/analitico-landing";

export const metadata: Metadata = {
  title: "Atlas | Inteligência aberta sobre compras públicas municipais",
  description:
    "Analise gratuitamente, sem cadastro, a participação de Micro e Pequenas Empresas (MPE) e a origem dos fornecedores nas compras públicas do seu município.",
};

type HomePageProps = {
  searchParams: Promise<{ municipio?: string }>;
};

export default async function Home({ searchParams }: HomePageProps) {
  const { municipio } = await searchParams;

  return (
    <main className="min-h-screen bg-background text-foreground">
      {/* NAVBAR */}
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-6 lg:px-8">
          <div className="relative h-8 w-27.5">
            <Image
              src="/fundoclaro.svg"
              alt="Atlas"
              width={110}
              height={34}
              className="h-8 w-auto object-contain dark:hidden"
              priority
            />

            <Image
              src="/fundoescuro.svg"
              alt="Atlas"
              width={110}
              height={34}
              className="hidden h-8 w-auto object-contain dark:block"
              priority
            />
          </div>

          <nav
            className="hidden items-center gap-8 md:flex"
            aria-label="Navegação principal"
          >
            <a
              href="#modulo-analitico"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Módulo analítico
            </a>

            <a
              href="#metodologia"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Metodologia
            </a>

            <Link
              href="/cadastro"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Cadastrar empresa
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />

            <Button render={<Link href="/login" />} variant="outline" size="sm">
              Entrar
            </Button>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="border-b bg-linear-to-b from-primary/5 to-background">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-6 py-16 lg:px-8 lg:py-24">
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-medium text-primary">
            <Sparkles className="size-3.5" />
            GovTech ágil, não órgão de controle
          </span>

          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance md:text-5xl">
            Inteligência aberta sobre{" "}
            <span className="text-primary">compras públicas municipais</span>
          </h1>

          <p className="max-w-2xl text-lg leading-8 text-muted-foreground">
            Analise gratuitamente, sem necessidade de cadastro, a participação
            de Micro e Pequenas Empresas e a origem dos fornecedores nas
            despesas empenhadas do seu município.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              render={<a href="#modulo-analitico" />}
              size="lg"
              className="gap-2"
            >
              Explorar análise
              <ArrowRight className="size-4" />
            </Button>

            <Button
              render={<Link href="/cadastro" />}
              size="lg"
              variant="outline"
              className="gap-2"
            >
              Cadastrar empresa para oportunidades
            </Button>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-primary" /> Gratuito e sem
              cadastro
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-primary" /> Dados de despesas
              empenhadas
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-primary" /> Abrangência
              nacional
            </span>
          </div>
        </div>
      </section>

      {/* EXPLICAÇÃO CURTA */}
      <section className="border-b py-14">
        <div className="mx-auto grid max-w-7xl gap-8 px-6 md:grid-cols-3 lg:px-8">
          {[
            {
              icon: Database,
              titulo: "Módulo analítico",
              texto:
                "Retrospectivo e público: apura a participação de MPE e a origem dos fornecedores a partir das despesas empenhadas dos municípios.",
            },
            {
              icon: BarChart3,
              titulo: "Feito para gestores e SEBRAE",
              texto:
                "Indicadores claros, com tabelas equivalentes aos gráficos e metodologia transparente para apoiar a gestão local.",
            },
            {
              icon: Building2,
              titulo: "Módulo de oportunidades",
              texto:
                "Prospectivo e para empresas: alerta fornecedores assinantes sobre contratações compatíveis com seu CNAE e municípios de interesse.",
            },
          ].map(({ icon: Icon, titulo, texto }) => (
            <div
              key={titulo}
              className="flex flex-col gap-3 rounded-xl border bg-card p-6"
            >
              <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-5" />
              </div>

              <h3 className="text-base font-semibold">{titulo}</h3>
              <p className="text-sm leading-6 text-muted-foreground">{texto}</p>
            </div>
          ))}
        </div>
      </section>

      {/* MÓDULO ANALÍTICO EMBUTIDO */}
      <section
        id="modulo-analitico"
        className="scroll-mt-20 border-b bg-muted/30 py-16"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Módulo analítico · acesso livre
            </p>

            <h2 className="mt-3 text-3xl font-semibold tracking-tight">
              Escolha um município e explore os indicadores
            </h2>

            <p className="mt-3 text-base leading-7 text-muted-foreground">
              Selecione município, período e origem do fornecedor. Os
              indicadores e gráficos abaixo são recalculados imediatamente, sem
              necessidade de login.
            </p>
          </div>

          <AnaliticoLanding municipioInicial={municipio} />
        </div>
      </section>

      {/* METODOLOGIA */}
      <section id="metodologia" className="scroll-mt-20 border-b py-16">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Metodologia
            </p>

            <h2 className="mt-3 text-3xl font-semibold tracking-tight">
              Como os indicadores são calculados
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {[
              {
                titulo: "Total das compras consideradas",
                texto:
                  "Soma das despesas empenhadas nas 7 naturezas de despesa consideradas pela metodologia. Nenhum dado é descartado na ingestão — apenas filtrado na apuração dos indicadores.",
              },
              {
                titulo: "MPE = ME + EPP",
                texto:
                  "MPE é a soma de Microempresa e EPP. MEI é identificado separadamente pelo marcador da base do Simples e nunca é somado como categoria de porte à parte.",
              },
              {
                titulo: "Porte e origem são eixos independentes",
                texto:
                  "Porte (MEI, ME, EPP, Demais) e origem geográfica (município, outro município do mesmo estado, fora do estado) nunca são combinados como se um fosse subconjunto do outro.",
              },
              {
                titulo: "Dados não identificados",
                texto:
                  "Fornecedores sem CNPJ, porte ou localização conhecidos permanecem no total considerado e aparecem como 'não identificado', em vez de serem descartados.",
              },
            ].map((item) => (
              <div key={item.titulo} className="rounded-xl border bg-card p-6">
                <h3 className="text-sm font-semibold">{item.titulo}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {item.texto}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA CADASTRO */}
      <section className="border-b bg-primary/5 py-16">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-6 text-center lg:px-8">
          <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <MapPin className="size-6" />
          </div>

          <h2 className="max-w-xl text-3xl font-semibold tracking-tight">
            Sua empresa quer ser avisada sobre novas licitações?
          </h2>

          <p className="max-w-xl text-base leading-7 text-muted-foreground">
            Cadastre sua empresa por CNPJ, escolha CNAEs e municípios de
            interesse e receba alertas de oportunidades compatíveis assim que
            forem publicadas.
          </p>

          <Button
            render={<Link href="/cadastro" />}
            size="lg"
            className="mt-2 gap-2"
          >
            Cadastrar minha empresa
            <ArrowRight className="size-4" />
          </Button>

          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5" />
            Liberação manual pelo administrador. Sem cobrança nesta fase.
          </p>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-background">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-10 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <div className="flex items-center gap-3">
            <Image
              src="/fundoclaro.svg"
              alt="Atlas"
              width={100}
              height={32}
              className="h-7 w-auto object-contain"
            />

            <p className="hidden text-xs text-muted-foreground sm:block">
              GovTech ágil de compras públicas municipais
            </p>
          </div>

          <p className="text-xs text-muted-foreground">
            Dados de despesas empenhadas municipais · uso não substitui controle
            interno ou externo oficial.
          </p>
        </div>
      </footer>
    </main>
  );
}
