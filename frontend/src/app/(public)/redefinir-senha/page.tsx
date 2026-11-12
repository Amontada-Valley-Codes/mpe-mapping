import { Header } from "@/features/marketing/components/Header";
import { Footer } from "@/features/marketing/components/Footer";
import { ResetPassword } from "@/features/cadastro-gratis/components/TokenActions";

export const metadata = { title: "Trocar a senha", robots: { index: false } };

export default async function Page({ searchParams }: PageProps<"/redefinir-senha">) {
  const { token } = await searchParams;
  const valor = typeof token === "string" ? token : "";
  return (
    <>
      <Header solid />
      <main className="min-h-[70vh] bg-white text-ink">
        <div className="mx-auto flex max-w-[560px] flex-col px-5 pt-32 pb-20 md:px-8">
          {/* key: "Pedir um novo link" volta para a mesma página sem token e zera o formulário. */}
          <ResetPassword key={valor} token={valor} />
        </div>
      </main>
      <Footer />
    </>
  );
}
