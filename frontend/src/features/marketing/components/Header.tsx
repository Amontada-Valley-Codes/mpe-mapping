
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Brand } from "@/shared/components/Brand";

export function Header() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 30);
    };

    handleScroll();

    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 text-white transition-all duration-300 ${
        scrolled
          ? "border-b border-white/10 bg-[#082638]/95 shadow-md backdrop-blur-md"
          : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex min-h-20 w-[calc(100%-40px)] max-w-[1360px] items-center justify-between gap-6 md:w-[calc(100%-56px)] xl:w-[calc(100%-96px)] lg:min-h-26">
        <Brand dark />

        <nav
          aria-label="Navegação principal"
          className="hidden items-center gap-8 text-sm text-slate-200 md:flex"
        >
          <a
            className="transition-colors hover:text-white"
            href="#sobre"
          >
            Sobre o Atlas
          </a>

          <a
            className="transition-colors hover:text-white"
            href="#publicos"
          >
            Para quem é
          </a>

          <a
            className="transition-colors hover:text-white"
            href="#funcionalidades"
          >
            Funcionalidades
          </a>

          <a
            className="transition-colors hover:text-white"
            href="#planos"
          >
            Planos
          </a>
        </nav>

        <Link
          className="text-sm font-medium transition-colors hover:text-blue-200"
          href="/login"
        >
          Entrar
        </Link>
      </div>
    </header>
  );
}
