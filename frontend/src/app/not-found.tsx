import Link from "next/link";
import { Brand } from "@/shared/components/Brand";
export default function NotFound() {
  return (
    <main className="grid min-h-screen place-content-center gap-6 px-6 text-center">
      <div className="mx-auto">
        <Brand />
      </div>
      <p className="eyebrow justify-center">404 / FORA DO HORIZONTE</p>
      <h1 className="text-3xl font-medium">Este caminho não foi encontrado.</h1>
      <p className="text-sm text-slate-500">
        Volte ao início para encontrar seu próximo destino.
      </p>
      <Link className="btn-primary mx-auto mt-3" href="/">
        Voltar ao Atlas
      </Link>
    </main>
  );
}
