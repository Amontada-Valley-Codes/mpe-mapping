"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

/**
 * Lista de anos com o mesmo visual da escolha de município: botão com seta
 * que gira ao abrir e opções com marca na escolhida. Funciona no teclado
 * (setas, Enter, Esc, Home e End).
 */
export function YearSelect({
  label,
  value,
  years,
  onChange,
  disabled = false,
}: {
  label: string;
  value: number | undefined;
  years: number[];
  onChange: (year: number) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const openList = () => {
    if (disabled || !years.length) return;
    const index = Math.max(0, years.indexOf(value ?? years[0]));
    setActive(index);
    setOpen(true);
    requestAnimationFrame(() => listRef.current?.focus());
  };

  const choose = (year: number) => {
    onChange(year);
    setOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <div ref={ref} className="relative min-w-0">
      <label id={`${id}-label`} className="mb-1.5 block text-sm font-semibold text-ink">
        {label}
      </label>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled || !years.length}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            openList();
          }
        }}
        className="flex h-11 w-full items-center justify-between gap-3 rounded-[10px] border border-[#a9b8c6] bg-white px-3 text-left text-[15px] text-ink transition-colors hover:border-ink focus:border-primary focus:ring-[3px] focus:ring-primary/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span id={`${id}-value`}>{value ?? "—"}</span>
        <ChevronDown
          size={16}
          aria-hidden
          className={`shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <ul
          ref={listRef}
          id={`${id}-list`}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={`${id}-label`}
          aria-activedescendant={`${id}-opt-${years[active]}`}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((i) => Math.min(years.length - 1, i + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => Math.max(0, i - 1));
            } else if (e.key === "Home") {
              e.preventDefault();
              setActive(0);
            } else if (e.key === "End") {
              e.preventDefault();
              setActive(years.length - 1);
            } else if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              choose(years[active]);
            } else if (e.key === "Escape" || e.key === "Tab") {
              setOpen(false);
              if (e.key === "Escape") buttonRef.current?.focus();
            }
          }}
          className="absolute top-full right-0 left-0 z-50 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-line bg-white py-1 shadow-[0_16px_40px_-12px_rgb(0_30_45/0.3)] outline-none"
        >
          {years.map((year, i) => (
            <li
              key={year}
              id={`${id}-opt-${year}`}
              role="option"
              aria-selected={year === value}
              onPointerEnter={() => setActive(i)}
              onClick={() => choose(year)}
              className={`flex min-h-11 cursor-pointer items-center justify-between px-4 text-[15px] text-ink ${i === active ? "bg-canvas" : ""}`}
            >
              {year}
              {year === value && <Check size={15} aria-hidden className="text-blue-600" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
