
import type { Metadata } from "next";
import {
  Public_Sans,
  Bricolage_Grotesque,
  Geist_Mono,
} from "next/font/google";
import "./globals.css";
import { Providers } from "@/shared/components/Providers";

// Texto: Public Sans, desenhada para serviços públicos; números limpos em tabelas.
const publicSans = Public_Sans({
  variable: "--font-text",
  subsets: ["latin"],
});

// Títulos e números em destaque.
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  icons: {
    icon: "/brand/atlas-icon.svg",
  },
  title: {
    default: "Atlas · Inteligência para novas oportunidades",
    template: "%s | Atlas",
  },
  description:
    "Encontre oportunidades públicas compatíveis com sua empresa. Transforme dados de contratações públicas em inteligência para decisão.",
};

export default function RootLayout({
  children,
}: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      data-scroll-behavior="smooth"
      className={`${publicSans.variable} ${bricolage.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
