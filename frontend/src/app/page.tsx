import { Header } from "@/features/marketing/components/Header";
import { Hero } from "@/features/marketing/components/Hero";
import { About } from "@/features/marketing/components/About";
import { Audience } from "@/features/marketing/components/Audience";
import { Features } from "@/features/marketing/components/Features";
import { Territories } from "@/features/marketing/components/Territorios";
import { Pricing } from "@/features/marketing/components/Pricing";
import { Footer } from "@/features/marketing/components/Footer";

export default function Home() {
  return (
    <main className="overflow-x-clip bg-white font-sans text-[#082638]">
      <Header />
      <Hero />
      <About />
      <Audience />
      <Features />
      <Territories />
      <div className="bg-white text-[#082638]"><Pricing /></div>
      <Footer />
    </main>
  );
}
