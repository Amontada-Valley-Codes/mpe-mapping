"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { NOTA_CURTA, SETE_ELEMENTOS } from "@/features/analytics/natureza";

const GAP = 8;
const EDGE = 16;

/**
 * Botão "?" que abre a explicação do "Gasto com compras". Abre com clique,
 * Enter ou Espaço; fecha com Esc ou clicando fora.
 *
 * A explicação abre numa camada acima da página (portal), para não ser
 * cortada pelo card onde o botão está, e fica sempre dentro da tela.
 */
export function ScopeHelp({ tone = "light" }: { tone?: "light" | "dark" }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  }>();
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // Abaixo do botão; se não couber, acima. Na horizontal, centrado no botão
  // mas sem passar das bordas da tela.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const b = button.current?.getBoundingClientRect();
      if (!b) return;
      const vw = document.documentElement.clientWidth;
      const width = Math.min(340, vw - EDGE * 2);
      const left = Math.min(
        Math.max(b.left + b.width / 2 - width / 2, EDGE),
        vw - width - EDGE,
      );
      const height = panel.current?.scrollHeight ?? 0;
      const roomBelow = window.innerHeight - EDGE - (b.bottom + GAP);
      const roomAbove = b.top - GAP - EDGE;
      // Cabe embaixo: embaixo. Senão, cabe em cima: em cima. Se não couber em
      // nenhum, vai para o lado com mais espaço e rola por dentro.
      const up = height > roomBelow && (height <= roomAbove || roomAbove > roomBelow);
      const maxHeight = Math.max(up ? roomAbove : roomBelow, 160);
      const shown = Math.min(height, maxHeight);
      const top = up ? b.top - GAP - shown : b.bottom + GAP;
      setPos({ top, left, width, maxHeight });
    };
    place();
    // Segunda passada: já com a altura real da explicação.
    const frame = requestAnimationFrame(place);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!button.current?.contains(t) && !panel.current?.contains(t))
        setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  return (
    <span className="relative inline-flex">
      <button
        ref={button}
        type="button"
        aria-label="O que entra neste número"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setPos(undefined);
          setOpen((v) => !v);
        }}
        className={`relative grid size-6 place-items-center rounded-full border after:absolute after:-inset-2.5 after:content-[''] text-[13px] leading-none font-bold ${
          tone === "dark"
            ? "border-white/40 text-white hover:bg-white/10 focus-visible:outline-[#8fbfff]"
            : "border-[#a9b8c6] bg-white text-ink hover:bg-canvas"
        }`}
      >
        ?
      </button>
      {open &&
        createPortal(
          <div
            ref={panel}
            id={id}
            role="region"
            aria-label="O que entra neste número"
            style={{
              top: pos?.top ?? 0,
              left: pos?.left ?? 0,
              width: pos?.width ?? 340,
              maxHeight: pos?.maxHeight,
              visibility: pos ? "visible" : "hidden",
            }}
            className="fixed z-[60] flex flex-col gap-1.5 overflow-y-auto overscroll-contain rounded-[14px] border border-line bg-white p-4 text-left text-sm leading-snug font-normal whitespace-normal text-ink shadow-[0_16px_40px_-12px_rgb(0_30_45/0.3)]"
          >
            <strong>O que entra neste número</strong>
            <span className="text-muted-foreground">
              Só o que a prefeitura empenhou para comprar, nestes 7 tipos de
              despesa:
            </span>
            <ol className="list-decimal pl-5">
              {SETE_ELEMENTOS.map((e) => (
                <li key={e.codigo}>{e.nome}</li>
              ))}
            </ol>
            <span className="text-muted-foreground">
              Salários, dívidas e repasses ficam de fora.{" "}
              <Link href="/metodologia" className="font-semibold underline">
                Metodologia
              </Link>
            </span>
          </div>,
          document.body,
        )}
    </span>
  );
}

/** Nota curta com o asterisco, para ficar logo abaixo do valor. */
export function ScopeNote({ className = "" }: { className?: string }) {
  return (
    <p className={`text-sm ${className}`}>
      * {NOTA_CURTA}{" "}
      <Link
        href="/metodologia"
        className="font-semibold whitespace-nowrap underline"
      >
        Entenda o cálculo
      </Link>
    </p>
  );
}
