import Link from "next/link";
export default function Page() {
  return (
    <main className="grid min-h-screen place-content-center gap-5 px-6 text-center">
      <p className="eyebrow justify-center">ACESSO RESTRITO</p>
      <h1 className="text-3xl font-medium">
        Este ambiente pertence a outro perfil.
      </h1>
      <p className="text-sm text-slate-500">
        Use uma conta com a permissão correspondente.
      </p>
      <Link href="/dashboard" className="btn-primary mx-auto">
        Voltar ao meu ambiente
      </Link>
    </main>
  );
}
