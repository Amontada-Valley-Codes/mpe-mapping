"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { ArrowUpRight, Menu } from "lucide-react";

import { Brand } from "@/shared/components/Brand";
import { Button } from "@/shared/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/shared/ui/sheet";
import { cn } from "@/shared/lib/utils";

const links = [
  { label: "Sobre o Atlas", id: "sobre" },
  { label: "Para quem é", id: "publicos" },
  { label: "Funcionalidades", id: "funcionalidades" },
  { label: "Territórios", id: "territorios" },
  { label: "Planos", id: "planos" },
];

// Quantos px de scroll levam o header do tamanho total ao compacto
const SCROLL_RANGE = 120;

export function Header() {
  const [active, setActive] = useState("");
  const [open, setOpen] = useState(false);

  const { scrollY } = useScroll();

  // 0 → 1 conforme rola, suavizado por uma spring (sem overshoot)
  const raw = useTransform(scrollY, [0, SCROLL_RANGE], [0, 1], {
    clamp: true,
  });
  const progress = useSpring(raw, { stiffness: 140, damping: 30, mass: 0.5 });

  // Tamanho: só o contêiner anima
  const maxWidth = useTransform(progress, [0, 1], [1360, 1040]);
  const marginTop = useTransform(progress, [0, 1], [0, 12]);
  const paddingInline = useTransform(progress, [0, 1], [0, 24]);
  const paddingBlock = useTransform(progress, [0, 1], [20, 10]);

  // Fundo de vidro: blur fixo, só a opacidade anima
  const glassVisibility = useTransform(progress, (v) =>
    v > 0.01 ? "visible" : "hidden",
  );

  // Scroll-spy sem ler layout a cada scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );

    links.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  // Ao voltar para o topo, limpa o destaque
  useMotionValueEvent(scrollY, "change", (y) => {
    if (y < 200) setActive("");
  });

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-5 text-white md:px-7 xl:px-12">
      <motion.div
        style={{ maxWidth, marginTop, paddingInline, paddingBlock }}
        className="relative isolate mx-auto flex w-full items-center justify-between gap-4"
      >
        {/* Camada de vidro: blur fixo, só a opacidade muda */}
        <motion.div
          aria-hidden="true"
          style={{ opacity: progress, visibility: glassVisibility }}
          className="pointer-events-none absolute inset-0 -z-10 rounded-full border border-white/10 bg-[#082638]/80 shadow-[0_8px_32px_rgba(0,0,0,0.28)] backdrop-blur-md will-change-[opacity]"
        />

        <Brand dark />

        {/* Navegação desktop */}
        <nav
          aria-label="Navegação principal"
          className="hidden items-center gap-1 lg:flex"
        >
          {links.map((link) => {
            const isActive = active === link.id;
            return (
              <Link
                key={link.id}
                href={`/#${link.id}`}
                className={cn(
                  "relative rounded-full px-4 py-2 text-sm transition-colors duration-300",
                  isActive ? "text-white" : "text-slate-300 hover:text-white",
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="nav-active-pill"
                    className="absolute inset-0 rounded-full bg-white/10 ring-1 ring-white/10"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <span className="relative z-10">{link.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Ações desktop */}
        <div className="hidden items-center gap-2 lg:flex">
          <Button
            variant="ghost"
            nativeButton={false}
            render={<Link href="/login" />}
            className="rounded-full px-5 text-sm text-slate-200 hover:bg-white/10 hover:text-white"
          >
            Entrar
          </Button>

          <Button
            nativeButton={false}
            render={<Link href="/cadastro" />}
            className="group rounded-full bg-[#1677ff] px-5 text-sm font-medium text-white transition-[transform,background-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:bg-[#0868e9] hover:shadow-[0_8px_24px_-6px_rgba(22,119,255,0.7)]"
          >
            Criar conta
            <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Button>
        </div>

        {/* Menu mobile */}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                aria-label="Abrir menu"
                className="rounded-full text-white hover:bg-white/10 hover:text-white lg:hidden"
              />
            }
          >
            <Menu className="size-5" />
          </SheetTrigger>

          <SheetContent
            side="right"
            className="w-[min(86vw,360px)] border-white/10 bg-[#062637] p-0 text-white"
          >
            <SheetTitle className="sr-only">Menu de navegação</SheetTitle>

            <div className="flex h-full flex-col px-6 pt-8 pb-8">
              <div onClick={() => setOpen(false)}>
                <Brand dark />
              </div>

              <nav
                aria-label="Navegação mobile"
                className="mt-10 flex flex-col gap-1"
              >
                {links.map((link) => (
                  <Link
                    key={link.id}
                    href={`/#${link.id}`}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "rounded-2xl px-4 py-3.5 text-base transition-colors",
                      active === link.id
                        ? "bg-white/10 text-white"
                        : "text-slate-300 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>

              <div className="mt-auto flex flex-col gap-3">
                <Button
                  variant="outline"
                  nativeButton={false}
                  render={<Link href="/login" onClick={() => setOpen(false)} />}
                  className="h-12 rounded-full border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white"
                >
                  Entrar
                </Button>

                <Button
                  nativeButton={false}
                  render={
                    <Link href="/cadastro" onClick={() => setOpen(false)} />
                  }
                  className="h-12 rounded-full bg-[#1677ff] text-white hover:bg-[#0868e9]"
                >
                  Criar conta <ArrowUpRight className="size-4" />
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </motion.div>
    </header>
  );
}