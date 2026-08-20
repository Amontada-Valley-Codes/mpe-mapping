"use client";

import {
  ArrowRight,
  BarChart3,
  Building2,
  ChevronRight,
  Database,
  MapPin,
  Search,
  TrendingUp,
} from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#070d19] text-slate-100">
      {/* NAVBAR */}
      <header className="fixed left-0 right-0 top-0 z-50 border-b border-[#1c2a3d] bg-[#070d19]/95 backdrop-blur">
        <div className="mx-auto flex h-[72px] max-w-[1280px] items-center justify-between px-6 lg:px-8">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1677ff]">
              <Building2 size={19} strokeWidth={2} />
            </div>

            <div className="leading-none">
              <p className="text-[15px] font-semibold tracking-wide text-white">
                SEBRAE
              </p>
              <p className="mt-1 text-[10px] text-slate-500">
                Inteligência para pequenos negócios
              </p>
            </div>
          </div>

          {/* Navigation */}
          <nav className="hidden items-center gap-8 md:flex">
            <a
              href="#problema"
              className="text-sm text-slate-400 transition hover:text-white"
            >
              O problema
            </a>

            <a
              href="#solucao"
              className="text-sm text-slate-400 transition hover:text-white"
            >
              A solução
            </a>

            <a
              href="#como-funciona"
              className="text-sm text-slate-400 transition hover:text-white"
            >
              Como funciona
            </a>
          </nav>

          {/* CTA */}
          <button className="group flex items-center gap-2 rounded-lg border border-[#26364c] bg-[#101a2a] px-4 py-2.5 text-sm font-medium text-white transition hover:border-[#3189ff] hover:bg-[#13233a]">
            Acessar plataforma
            <ArrowRight
              size={15}
              className="transition-transform group-hover:translate-x-0.5"
            />
          </button>
        </div>
      </header>

      {/* HERO */}
      <section className="relative overflow-hidden pt-[72px]">
        <div className="mx-auto grid min-h-[720px] max-w-[1280px] items-center gap-16 px-6 py-24 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
          {/* Hero text */}
          <div className="relative z-10">
            <div className="mb-7 inline-flex items-center gap-2 rounded-sm border border-[#24344a] bg-[#0d1625] px-3 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2585ff]" />
              <span className="text-[11px] font-medium uppercase tracking-[0.15em] text-slate-400">
                Inteligência em compras públicas
              </span>
            </div>

            <h1 className="max-w-[650px] text-5xl font-semibold leading-[1.08] tracking-[-0.04em] text-white md:text-4xl">
              Transformando dados públicos em{" "}
              <span className="text-[#3189ff]">oportunidades.</span>
            </h1>

            <p className="mt-7 max-w-[570px] text-[17px] leading-8 text-slate-400">
              Uma plataforma criada para simplificar a análise de gastos
              públicos e ajudar o Sebrae a identificar oportunidades para
              micro e pequenas empresas.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <button className="group flex items-center gap-2 rounded-lg bg-[#1677ff] px-5 py-3 text-sm font-semibold text-white shadow-[0_8px_30px_rgba(22,119,255,0.18)] transition hover:bg-[#2683ff]">
                <a href="#solucao">Conhecer a solução</a>
                <ArrowRight
                  size={16}
                  className="transition-transform group-hover:translate-x-1"
                />
              </button>

              <a
                href="#como-funciona"
                className="flex items-center gap-2 px-3 py-3 text-sm font-medium text-slate-400 transition hover:text-white"
              >
                Como funciona
                <ChevronRight size={15} />
              </a>
            </div>

            <div className="mt-12 flex items-center gap-8 border-t border-[#182537] pt-7">
              <div>
                <p className="text-xl font-semibold text-white">32</p>
                <p className="mt-1 text-xs text-slate-500">
                  municípios analisados
                </p>
              </div>

              <div className="h-8 w-px bg-[#1c2a3d]" />

              <div>
                <p className="text-xl font-semibold text-white">1.284</p>
                <p className="mt-1 text-xs text-slate-500">
                  MPEs encontradas
                </p>
              </div>
            </div>
          </div>

          {/* Dashboard preview */}
          <div className="relative">
            <div className="absolute -inset-10 rounded-full bg-[#126dff]/5 blur-3xl" />

            <div className="relative overflow-hidden rounded-xl border border-[#233349] bg-[#0d1625] shadow-2xl shadow-black/30">
              {/* Fake browser/header */}
              <div className="flex h-12 items-center justify-between border-b border-[#1d2a3d] bg-[#0a1220] px-4">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full bg-[#26364c]" />
                  <div className="h-2 w-2 rounded-full bg-[#26364c]" />
                  <div className="h-2 w-2 rounded-full bg-[#26364c]" />
                </div>

                <div className="rounded-md border border-[#1b2a3d] bg-[#101a2a] px-3 py-1 text-[9px] text-slate-500">
                  dashboard.sebrae
                </div>

                <div className="w-10" />
              </div>

              {/* Dashboard */}
              <div className="flex">
                {/* Sidebar */}
                <aside className="hidden w-[150px] shrink-0 border-r border-[#1d2a3d] bg-[#08111f] p-3 sm:block">
                  <div className="mb-7 flex items-center gap-2 px-2">
                    <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[#1677ff]">
                      <Building2 size={12} />
                    </div>
                    <span className="text-[10px] font-semibold text-white">
                      SEBRAE
                    </span>
                  </div>

                  <div className="space-y-1">
                    {[
                      ["Dashboard", true],
                      ["Empresas", false],
                      ["Mapa", false],
                      ["Análises", false],
                      ["Relatórios", false],
                    ].map(([label, active]) => (
                      <div
                        key={label as string}
                        className={`rounded-md px-2.5 py-2 text-[9px] ${
                          active
                            ? "bg-[#092653] text-white"
                            : "text-slate-500"
                        }`}
                      >
                        {label as string}
                      </div>
                    ))}
                  </div>
                </aside>

                {/* Main dashboard */}
                <div className="min-w-0 flex-1 p-5">
                  <div className="mb-5">
                    <p className="text-[8px] uppercase tracking-wider text-slate-500">
                      Visão geral
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-white">
                      Inteligência de mercado
                    </h3>
                  </div>

                  {/* Mini filters */}
                  <div className="mb-4 grid grid-cols-3 gap-2">
                    {["Município", "Setor", "Porte"].map((item) => (
                      <div
                        key={item}
                        className="rounded-md border border-[#223248] bg-[#111c2d] px-3 py-2"
                      >
                        <p className="text-[7px] text-slate-500">{item}</p>
                        <p className="mt-1 text-[8px] text-slate-300">
                          Todos
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* KPIs */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      ["1.284", "MPEs encontradas"],
                      ["32", "Municípios"],
                      ["R$ 4,21 mi", "Despesas analisadas"],
                    ].map(([value, label]) => (
                      <div
                        key={label}
                        className="rounded-lg border border-[#223248] bg-[#111c2d] p-3"
                      >
                        <p className="text-sm font-semibold text-white">
                          {value}
                        </p>
                        <p className="mt-1 text-[7px] text-slate-500">
                          {label}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Chart area */}
                  <div className="mt-3 grid grid-cols-[1.4fr_1fr] gap-3">
                    <div className="rounded-lg border border-[#223248] bg-[#111c2d] p-3">
                      <p className="text-[8px] font-medium text-slate-300">
                        MPEs por município
                      </p>

                      <div className="mt-5 flex h-[115px] items-end gap-3">
                        {[82, 58, 48, 39, 34].map((height, index) => (
                          <div
                            key={index}
                            className="flex flex-1 flex-col items-center justify-end"
                          >
                            <div
                              className="w-full rounded-t-sm bg-[#2d88ff]"
                              style={{ height: `${height}px` }}
                            />
                            <span className="mt-2 text-[6px] text-slate-600">
                              {["Fort.", "Sob.", "Jua.", "Cau.", "Mar."][index]}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-lg border border-[#223248] bg-[#111c2d] p-3">
                      <p className="text-[8px] font-medium text-slate-300">
                        Oportunidades
                      </p>

                      <div className="mt-4 space-y-3">
                        {[
                          ["Materiais", "Alto"],
                          ["Serviços", "Médio"],
                          ["Transporte", "Alto"],
                        ].map(([name, status]) => (
                          <div
                            key={name}
                            className="flex items-center justify-between"
                          >
                            <div className="flex items-center gap-2">
                              <div className="h-5 w-5 rounded bg-[#0c2344]" />
                              <span className="text-[7px] text-slate-400">
                                {name}
                              </span>
                            </div>

                            <span className="text-[7px] text-[#3b9cff]">
                              {status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Demo label */}
              <div className="absolute bottom-3 right-3 rounded-md border border-[#26364c] bg-[#0a1220]/90 px-2 py-1 text-[7px] text-slate-500">
                Dados demonstrativos
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PROBLEM */}
      <section
        id="problema"
        className="border-t border-[#182537] bg-[#09111f] py-24"
      >
        <div className="mx-auto max-w-[1100px] px-6 lg:px-8">
          <div className="max-w-[680px]">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#3189ff]">
              O problema
            </p>

            <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-white md:text-4xl">
              Encontrar oportunidades não deveria exigir horas de pesquisa.
            </h2>

            <p className="mt-5 text-base leading-7 text-slate-400">
              Informações importantes estão espalhadas por diferentes portais
              públicos. O agente precisa navegar entre sistemas, cruzar
              informações e organizar os dados manualmente.
            </p>
          </div>

          {/* Workflow */}
          <div className="mt-14 grid gap-px overflow-hidden rounded-xl border border-[#213047] bg-[#213047] md:grid-cols-5">
            {[
              {
                icon: Search,
                title: "Pesquisar",
                text: "Encontrar informações em diferentes portais.",
              },
              {
                icon: Database,
                title: "Coletar",
                text: "Reunir despesas e informações.",
              },
              {
                icon: Building2,
                title: "Identificar",
                text: "Encontrar fornecedores e empresas.",
              },
              {
                icon: MapPin,
                title: "Comparar",
                text: "Analisar região e localização.",
              },
              {
                icon: BarChart3,
                title: "Analisar",
                text: "Transformar dados em insights.",
              },
            ].map(({ icon: Icon, title, text }) => (
              <div
                key={title}
                className="bg-[#0d1727] p-6 transition hover:bg-[#101d30]"
              >
                <Icon size={19} className="text-[#3189ff]" />

                <h3 className="mt-5 text-sm font-semibold text-white">
                  {title}
                </h3>

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SOLUTION */}
      <section id="solucao" className="border-t border-[#182537] py-24">
        <div className="mx-auto max-w-[1100px] px-6 lg:px-8">
          <div className="grid items-center gap-16 md:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#3189ff]">
                A solução
              </p>

              <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-white md:text-4xl">
                Uma única plataforma para transformar dados em decisões.
              </h2>

              <p className="mt-5 max-w-[500px] text-base leading-7 text-slate-400">
                O Sebrae Compras Inteligentes centraliza informações e
                simplifica a análise para que o agente consiga encontrar
                padrões, empresas e oportunidades com muito mais agilidade.
              </p>

              <button className="group mt-8 flex items-center gap-2 text-sm font-medium text-[#4b9aff] transition hover:text-white">
                Conheça a plataforma
                <ArrowRight
                  size={15}
                  className="transition-transform group-hover:translate-x-1"
                />
              </button>
            </div>

            <div className="space-y-3">
              {[
                {
                  icon: Database,
                  title: "Dados centralizados",
                  text: "Informações organizadas em um único ambiente.",
                },
                {
                  icon: MapPin,
                  title: "Análise territorial",
                  text: "Entenda o comportamento de cada município.",
                },
                {
                  icon: Building2,
                  title: "Identificação de MPEs",
                  text: "Encontre empresas e entenda seu perfil.",
                },
                {
                  icon: TrendingUp,
                  title: "Novas oportunidades",
                  text: "Identifique mercados com potencial.",
                },
              ].map(({ icon: Icon, title, text }) => (
                <div
                  key={title}
                  className="group flex items-center gap-4 rounded-lg border border-[#1e2d41] bg-[#0d1727] p-4 transition hover:border-[#2b78cf] hover:bg-[#101d30]"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#203553] bg-[#0c1c31]">
                    <Icon size={18} className="text-[#3189ff]" />
                  </div>

                  <div>
                    <h3 className="text-sm font-medium text-white">
                      {title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">{text}</p>
                  </div>

                  <ChevronRight
                    size={15}
                    className="ml-auto text-slate-700 transition group-hover:text-slate-400"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section
        id="como-funciona"
        className="border-y border-[#182537] bg-[#09111f] py-24"
      >
        <div className="mx-auto max-w-[1100px] px-6 lg:px-8">
          <div className="max-w-[650px]">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#3189ff]">
              Como funciona
            </p>

            <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-white md:text-4xl">
              Do dado à oportunidade em poucos passos.
            </h2>

            <p className="mt-5 text-base leading-7 text-slate-400">
              Um processo que antes exigia diferentes fontes de informação
              passa a acontecer dentro de uma única plataforma.
            </p>
          </div>

          <div className="mt-14 grid gap-8 md:grid-cols-3">
            {[
              {
                number: "01",
                title: "Escolha o território",
                text: "Selecione uma região ou município e visualize seus principais indicadores.",
              },
              {
                number: "02",
                title: "Analise os gastos",
                text: "Explore despesas, categorias, valores e fornecedores públicos.",
              },
              {
                number: "03",
                title: "Encontre oportunidades",
                text: "Transforme padrões de compras em novas possibilidades para pequenos negócios.",
              },
            ].map((step) => (
              <div key={step.number} className="relative">
                <span className="text-4xl font-semibold tracking-[-0.05em] text-[#1a5da8]">
                  {step.number}
                </span>

                <h3 className="mt-5 text-lg font-semibold text-white">
                  {step.title}
                </h3>

                <p className="mt-3 text-sm leading-6 text-slate-500">
                  {step.text}
                </p>

                {step.number !== "03" && (
                  <div className="absolute right-0 top-7 hidden h-px w-16 bg-[#1d2d42] md:block" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="py-28">
        <div className="mx-auto max-w-[900px] px-6 text-center">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#3189ff]">
            Sebrae Compras Inteligentes
          </p>

          <h2 className="mx-auto mt-5 max-w-[700px] text-4xl font-semibold tracking-[-0.04em] text-white md:text-5xl">
            Mais inteligência para apoiar quem empreende.
          </h2>

          <p className="mx-auto mt-5 max-w-[600px] text-base leading-7 text-slate-400">
            Transforme dados públicos em informação útil, encontre novos
            caminhos e ajude pequenos negócios a enxergar oportunidades.
          </p>

          <button className="group mx-auto mt-9 flex items-center gap-2 rounded-lg bg-[#1677ff] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_8px_30px_rgba(22,119,255,0.16)] transition hover:bg-[#2683ff]">
            Acessar plataforma
            <ArrowRight
              size={16}
              className="transition-transform group-hover:translate-x-1"
            />
          </button>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-[#182537] bg-[#060c16]">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-5 px-6 py-8 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#1677ff]">
              <Building2 size={16} />
            </div>

            <div>
              <p className="text-xs font-semibold text-white">
                SEBRAE Compras Inteligentes
              </p>
              <p className="mt-1 text-[10px] text-slate-600">
                Inteligência para pequenos negócios
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-600">
            Dados demonstrativos para apresentação do projeto.
          </p>
        </div>
      </footer>
    </main>
  );
}