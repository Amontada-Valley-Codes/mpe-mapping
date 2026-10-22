import { Header } from "@/features/marketing/components/Header";
import { Footer } from "@/features/marketing/components/Footer";
import { LandingMunicipio } from "@/features/marketing/components/LandingMunicipio";
import { ParaQuem } from "@/features/marketing/components/ParaQuem";
import {
  Duvidas,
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
      </main>
      {/* A chamada final ("Comece pelo seu município") agora fica no rodapé */}
      <Footer cta />
    </>
  );
}
