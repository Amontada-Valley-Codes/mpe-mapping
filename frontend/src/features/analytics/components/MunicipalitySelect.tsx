
"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";

type Municipality = {
  codigo_municipio: string;
  nome_municipio: string;
};

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .trim();

export function MunicipalitySelect({
  municipalities,
  value,
  onChange,
  disabled = false,
  searchDisabled = disabled,
  label = "Município",
  placeholder = "Todos os municípios",
  excluded = [],
}: {
  municipalities: Municipality[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  searchDisabled?: boolean;
  label?: string;
  placeholder?: string;
  excluded?: string[];
}) {
  const id = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const selected = municipalities.find(
    (item) => item.codigo_municipio === value,
  );

  const matches = useMemo(() => {
    const term = normalize(search);

    return municipalities.filter(
      (item) =>
        normalize(item.nome_municipio).includes(term) &&
        !excluded.includes(item.codigo_municipio),
    );
  }, [municipalities, search, excluded]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setSearch("");
      }
    };

    document.addEventListener("pointerdown", handleOutside);

    return () => {
      document.removeEventListener("pointerdown", handleOutside);
    };
  }, [open]);

  useEffect(() => {
    if (disabled || searchDisabled) {
      setOpen(false);
    }
  }, [disabled, searchDisabled]);

  const toggleDropdown = () => {
    if (disabled) return;

    if (open) {
      setOpen(false);
      setSearch("");
    } else {
      setSearch("");
      setOpen(true);
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  };

  const handleSelect = (code: string) => {
    onChange(code);
    setOpen(false);
    setSearch("");
  };

  return (
    <div ref={containerRef} className="relative min-w-0">
      <label
        id={`${id}-label`}
        className="mb-2 block text-xs font-medium"
      >
        {label}
      </label>

      <button
        type="button"
        disabled={disabled}
        aria-labelledby={`${id}-label`}
        aria-expanded={open}
        aria-controls={`${id}-options`}
        aria-haspopup="listbox"
        onClick={toggleDropdown}
        className="flex h-[42px] w-full items-center justify-between gap-3 border border-slate-300 bg-white px-4 text-left text-sm text-[#082638] transition-colors hover:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="truncate">
          {selected?.nome_municipio ?? placeholder}
        </span>

        <ChevronDown
          size={16}
          className={`shrink-0 text-slate-500 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          id={`${id}-options`}
          className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden border border-slate-200 bg-white shadow-lg"
        >
          <div className="border-b border-slate-100 p-2">
            <div className="relative">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                ref={searchRef}
                type="search"
                value={search}
                disabled={searchDisabled}
                placeholder="Buscar município..."
                autoComplete="off"
                aria-label="Buscar município"
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setOpen(false);
                    setSearch("");
                  }

                  if (event.key === "Enter") {
                    event.preventDefault();

                    if (matches.length === 1) {
                      handleSelect(matches[0].codigo_municipio);
                    }
                  }
                }}
                className="h-9 w-full border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div
            role="listbox"
            aria-labelledby={`${id}-label`}
            className="max-h-60 overflow-y-auto py-1"
          >
            {!search && (
              <button
                type="button"
                role="option"
                aria-selected={!value}
                onClick={() => handleSelect("")}
                className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-slate-50"
              >
                <span>{placeholder}</span>
                {!value && (
                  <Check size={15} className="text-blue-600" />
                )}
              </button>
            )}

            {matches.map((item) => (
              <button
                key={item.codigo_municipio}
                type="button"
                role="option"
                aria-selected={value === item.codigo_municipio}
                onClick={() => handleSelect(item.codigo_municipio)}
                className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-sm text-[#082638] hover:bg-slate-50"
              >
                <span className="truncate">
                  {item.nome_municipio}
                </span>

                {value === item.codigo_municipio && (
                  <Check
                    size={15}
                    className="shrink-0 text-blue-600"
                  />
                )}
              </button>
            ))}

            {matches.length === 0 && (
              <p
                role="status"
                className="px-4 py-4 text-center text-xs text-slate-500"
              >
                Nenhum município encontrado.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
