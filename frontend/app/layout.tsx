import type { Metadata } from "next";
import { Poppins } from "next/font/google";

import { ThemeProvider } from "@/providers/theme-provider";
import { AuthProvider } from "@/features/auth/context/auth-context";

import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  icons: {
    icon: "/fundoescuro.svg",
  },
  title: {
    default: "Atlas | Inteligência sobre compras públicas municipais",
    template: "%s | Atlas",
  },
  description:
    "GovTech ágil de monitoramento de compras públicas: análise aberta de participação de MPE e oportunidades de negócio para empresas fornecedoras.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${poppins.variable} font-poppins`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <AuthProvider>{children}</AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}