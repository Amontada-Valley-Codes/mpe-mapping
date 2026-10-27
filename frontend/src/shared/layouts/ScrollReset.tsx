"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Nas áreas logadas quem rola é o painel de conteúdo, não a janela,
 * então o Next não volta ao topo sozinho. Ao trocar de página, volta.
 */
export function ScrollReset() {
  const pathname = usePathname();
  useEffect(() => {
    document.getElementById("conteudo")?.parentElement?.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}
