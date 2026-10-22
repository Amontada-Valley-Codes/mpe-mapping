import { Header } from "@/features/marketing/components/Header";
import { Footer } from "@/features/marketing/components/Footer";
import { LandingMunicipio } from "@/features/marketing/components/LandingMunicipio";
import { ParaQuem } from "@/features/marketing/components/ParaQuem";
import {
  Duvidas,
  Fechamento,
  Planos,
} from "@/features/marketing/components/LandingSections";

export default function Home() {
  return (
    <>
      <Header />
      <main className="bg-white text-ink">
        <LandingMunicipio />
        <ParaQuem />
        <Planos />
        <Duvidas />
        <Fechamento />
      </main>
      <Footer />
    </>
  );
}
