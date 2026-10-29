"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { ArrowUpRight, Menu } from "lucide-react";

import { Brand } from "@/shared/components/Brand";
import { logoutAction } from "@/features/auth/server/actions";
import { ROLE_HOME } from "@/shared/config/routes";
import type { SessionUser } from "@/shared/types/auth";
import { Button } from "@/shared/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/shared/ui/sheet";
import { cn } from "@/shared/lib/utils";

// Um item para cada seção do page.tsx.
const links = [
  { label: "O que mostra", id: "retrato" },
  { label: "Para quem", id: "para-quem" },
  { label: "Planos", id: "planos" },
  { label: "Dúvidas", id: "duvidas" },
];

// Quantos pixels de scroll levam o header do tamanho total ao compacto.
const SCROLL_RANGE = 120;
// A partir daqui o header já está na versão compacta (metade da transição).
const COMPACT_AT = SCROLL_RANGE / 2;

// Linha que cresce da esquerda para a direita no hover (só transform, barato).
const underline =
  "pointer-events-none absolute inset-x-4 bottom-1 z-10 h-px origin-left scale-x-0 bg-[#8fbfff] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100";

/**
 * `solid`: para páginas de fundo claro (como a página pública). O header já
 * começa na versão compacta, com o fundo escuro, para o texto branco aparecer.
 */
export function Header({
  solid = false,
  user,
}: {
  solid?: boolean;
  /** Quem já entrou vê "Meu painel" no lugar de Entrar e Criar conta. */
  user?: Pick<SessionUser, "role">;
} = {}) {
  const pathname = usePathname();
  const [active, setActive] = useState("");
  const [open, setOpen] = useState(false);
  const [scrolledCompact, setCompact] = useState(false);
  const compact = solid || scrolledCompact;

  // Enquanto uma rolagem iniciada por clique está em andamento, o scroll-spy
  // não pode mexer no destaque (senão a bolinha pula por todas as seções do caminho).
  const lock = useRef<ReturnType<typeof setTimeout> | null>(null);

  const armLock = (ms: number) => {
    if (lock.current) clearTimeout(lock.current);
    lock.current = setTimeout(() => {
      lock.current = null;
      if (window.scrollY < 200) setActive("");
    }, ms);
  };

  const { scrollY } = useScroll();

  // 0 → 1 conforme rola, suavizado por uma spring sem overshoot.
  const raw = useTransform(scrollY, [0, SCROLL_RANGE], [0, 1], {
    clamp: true,
  });

  const animated = useSpring(raw, {
    stiffness: 140,
    damping: 30,
    mass: 0.5,
  });
  const fixed = useMotionValue(1);
  const progress = solid ? fixed : animated;

  // Tamanho: somente o contêiner é animado.
  const maxWidth = useTransform(progress, [0, 1], [1360, 1040]);
  const marginTop = useTransform(progress, [0, 1], [0, 12]);
  const paddingInline = useTransform(progress, [0, 1], [0, 24]);
  const paddingBlock = useTransform(progress, [0, 1], [20, 10]);

  // Fundo de vidro: blur fixo, somente a opacidade muda.
  const glassVisibility = useTransform(progress, (v) =>
    v > 0.01 ? "visible" : "hidden",
  );

  useMotionValueEvent(scrollY, "change", (y) => {
    // O React ignora setState com o mesmo valor, então só renderiza ao cruzar o limite.
    setCompact(y > COMPACT_AT);

    if (lock.current) {
      // Ainda rolando por causa de um clique: renova o bloqueio até a rolagem parar.
      armLock(150);
    } else if (y < 200) {
      setActive("");
    }
  });

  // Scroll-spy sem ler o layout a cada evento de scroll.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (lock.current) return;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActive(entry.target.id);
          }
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );

    links.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => {
      observer.disconnect();
      if (lock.current) clearTimeout(lock.current);
    };
  }, []);

  // Clique: a bolinha vai direto para o item e a página rola suavemente até a seção.
  const goTo = (e: React.MouseEvent, id: string) => {
    setActive(id);
    setOpen(false);
    armLock(400);

    if (pathname === "/") {
      const el = document.getElementById(id);
      if (el) {
        e.preventDefault();
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        window.history.replaceState(null, "", `/#${id}`);
      }
    }
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-5 text-white md:px-7 xl:px-12">
      <motion.div
        style={{
          maxWidth,
          marginTop,
          paddingInline,
          paddingBlock,
        }}
        className="relative isolate mx-auto flex w-full items-center justify-between gap-4"
      >
        {/* Camada de vidro: blur fixo, somente a opacidade muda. */}
        <motion.div
          aria-hidden="true"
          style={{
            opacity: progress,
            visibility: glassVisibility,
          }}
          className="pointer-events-none absolute inset-0 -z-10 rounded-full border border-white/15 bg-ink/85 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-md will-change-[opacity]"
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
                onClick={(e) => goTo(e, link.id)}
                className={cn(
                  "group relative rounded-full px-4 py-2 text-sm transition-colors duration-300 focus-visible:outline-[#8fbfff]",
                  isActive ? "text-white" : "text-[#c9dbe8] hover:text-white",
                )}
              >
                {/* Bolinha: só na versão compacta, desliza até o item clicado */}
                {isActive && compact && (
                  <motion.span
                    layoutId="nav-active-pill"
                    className="absolute inset-0 rounded-full bg-white/10 ring-1 ring-white/10"
                    transition={{
                      type: "spring",
                      stiffness: 380,
                      damping: 32,
                    }}
                  />
                )}

                <span className="relative z-10">{link.label}</span>

                {/* Sublinhado: só na versão grande */}
                {!compact && <span aria-hidden="true" className={underline} />}
              </Link>
            );
          })}
        </nav>

        {/* Ações desktop */}
        <div className="hidden items-center gap-2 lg:flex">
          {user?.role === "cadastrado" ? (
            // A conta grátis já está no painel dela: o que falta aqui é sair.
            <form action={logoutAction}>
              <Button
                type="submit"
                variant="ghost"
                className="rounded-full px-5 text-sm text-[#c9dbe8] hover:bg-white/10 hover:text-white focus-visible:outline-[#8fbfff]"
              >
                Sair
              </Button>
            </form>
          ) : user ? (
            <Button
              nativeButton={false}
              render={<Link href={ROLE_HOME[user.role]} />}
              className="group rounded-full bg-[#0b6bf0] px-5 text-sm font-medium text-white transition-[transform,background-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:bg-[#0858c8] focus-visible:outline-[#8fbfff]"
            >
              Meu painel
              <ArrowUpRight className="size-4" />
            </Button>
          ) : (
            <>
              <Button
                variant="ghost"
                nativeButton={false}
                render={<Link href="/login" />}
                className={cn(
                  "group relative rounded-full px-5 text-sm text-[#c9dbe8] hover:text-white focus-visible:outline-[#8fbfff]",
                  compact ? "hover:bg-white/10" : "hover:bg-transparent",
                )}
              >
                Entrar
                {!compact && <span aria-hidden="true" className={underline} />}
              </Button>

              <Button
                nativeButton={false}
                render={<Link href="/cadastro" />}
                className="group rounded-full bg-[#0b6bf0] px-5 text-sm font-medium text-white transition-[transform,background-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:bg-[#0858c8] hover:shadow-[0_8px_24px_-6px_rgba(22,119,255,0.7)] focus-visible:outline-[#8fbfff]"
              >
                Criar conta
                <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Button>
            </>
          )}
        </div>

        {/* Menu mobile */}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                aria-label="Abrir menu"
                className="size-11 rounded-full text-white hover:bg-white/10 hover:text-white focus-visible:outline-[#8fbfff] lg:hidden"
              />
            }
          >
            <Menu className="size-5" />
          </SheetTrigger>

          <SheetContent
            side="right"
            className="w-[min(86vw,360px)] border-white/10 bg-ink p-0 text-white"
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
                    onClick={(e) => goTo(e, link.id)}
                    className={cn(
                      "rounded-2xl px-4 py-3.5 text-base transition-colors focus-visible:outline-[#8fbfff]",
                      active === link.id
                        ? "bg-white/10 text-white"
                        : "text-[#c9dbe8] hover:bg-white/5 hover:text-white",
                    )}
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>

              <div className="mt-auto flex flex-col gap-3">
                {user?.role === "cadastrado" ? (
                  <form action={logoutAction}>
                    <Button
                      type="submit"
                      variant="outline"
                      className="h-12 w-full rounded-full border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white"
                    >
                      Sair
                    </Button>
                  </form>
                ) : user ? (
                  <Button
                    nativeButton={false}
                    render={
                      <Link
                        href={ROLE_HOME[user.role]}
                        onClick={() => setOpen(false)}
                      />
                    }
                    className="h-12 rounded-full bg-[#0b6bf0] text-white hover:bg-[#0858c8]"
                  >
                    Meu painel
                    <ArrowUpRight className="size-4" />
                  </Button>
                ) : (
                  <>
                    <Button
                      variant="outline"
                      nativeButton={false}
                      render={
                        <Link href="/login" onClick={() => setOpen(false)} />
                      }
                      className="h-12 rounded-full border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white"
                    >
                      Entrar
                    </Button>

                    <Button
                      nativeButton={false}
                      render={
                        <Link href="/cadastro" onClick={() => setOpen(false)} />
                      }
                      className="h-12 rounded-full bg-[#0b6bf0] text-white hover:bg-[#0858c8]"
                    >
                      Criar conta
                      <ArrowUpRight className="size-4" />
                    </Button>
                  </>
                )}
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </motion.div>
    </header>
  );
}
