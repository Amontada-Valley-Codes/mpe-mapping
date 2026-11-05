import { Header } from "@/features/marketing/components/Header";
import { Footer } from "@/features/marketing/components/Footer";
import { ConfirmEmail } from "@/features/cadastro-gratis/components/TokenActions";

export const metadata = { title: "Confirmar e-mail", robots: { index: false } };

export default async function Page({ searchParams }: PageProps<"/confirmar-email">) {
  const { token } = await searchParams;
  return (
    <>
      <Header solid />
      <main className="min-h-[70vh] bg-white text-ink">
        <div className="mx-auto flex max-w-[560px] flex-col px-5 pt-32 pb-20 md:px-8">
          <ConfirmEmail token={typeof token === "string" ? token : ""} />
        </div>
      </main>
      <Footer />
    </>
  );
}
