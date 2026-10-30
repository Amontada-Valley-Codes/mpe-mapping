
import type { Metadata } from "next";
import { Public_Sans, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "@/shared/components/Providers";

// Texto: Public Sans, desenhada para serviços públicos; números limpos em tabelas.
const publicSans = Public_Sans({
  variable: "--font-text",
  subsets: ["latin"],
});

// Títulos e números em destaque. Fonte variável (SIL OFL) servida pelo projeto: o build não
// depende do Google Fonts, que às vezes derruba o Turbopack. Só o subconjunto latin (pt-BR).
const bricolage = localFont({
  src: "./fonts/BricolageGrotesque-latin.woff2",
  variable: "--font-bricolage",
  weight: "200 800",
  display: "swap",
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
