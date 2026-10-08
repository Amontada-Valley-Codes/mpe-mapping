import Link from "next/link";
import { Brand } from "@/shared/components/Brand";

export function Header() {
  return (
    <header className="absolute inset-x-0 top-0 z-20 text-white">
      <div className="mx-auto w-[calc(100%-40px)] max-w-[1360px] md:w-[calc(100%-56px)] xl:w-[calc(100%-96px)] flex min-h-20 items-center justify-between gap-6 lg:min-h-26">
        <Brand dark />
        <nav aria-label="Navegação principal" className="hidden items-center gap-8 text-sm text-slate-200 md:flex">
          <a className="hover:text-white" href="#sobre">Sobre o Atlas</a>
          <a className="hover:text-white" href="#publicos">Para quem é</a>
          <a className="hover:text-white" href="#funcionalidades">Funcionalidades</a>
          <a className="hover:text-white" href="#planos">Planos</a>
        </nav>
        <Link className="text-sm font-medium hover:text-blue-200" href="/login">Entrar</Link>
      </div>
    </header>
  );
}
