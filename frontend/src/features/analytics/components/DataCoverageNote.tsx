"use client";
import { useState, useSyncExternalStore } from "react";
import { Info, X } from "lucide-react";
import { TOTAL_MUNICIPIOS_CE } from "@/shared/config/municipios";

const DISMISS_KEY = "atlas-coverage-note-closed";
const DISMISS_EVENT = "atlas-coverage-note-closed";

// O "fechado" fica no sessionStorage; lido com useSyncExternalStore para
// valer em todas as páginas sem setState dentro de efeito.
function subscribe(onChange: () => void) {
  window.addEventListener(DISMISS_EVENT, onChange);
  return () => window.removeEventListener(DISMISS_EVENT, onChange);
}
function readClosed() {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

type Item = {
  codigo_municipio: string;
  nome_municipio: string;
  com_dados?: boolean;
};

/** Quais municípios têm dados completos, enquanto a base ainda não tem todos. */
export function coverage(list: Item[]) {
  const known = list.filter((m) => m.com_dados !== undefined);
  const withData = known.filter((m) => m.com_dados);
  return {
    partial: known.length > 0 && withData.length < known.length,
    names: withData.map((m) => m.nome_municipio),
    total: TOTAL_MUNICIPIOS_CE,
  };
}

function join(names: string[]) {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

export function DataCoverageNote({
  municipalities,
  className = "",
  dismissible = false,
}: {
  municipalities: Item[];
  className?: string;
  /** Mostra "Entendi"; fechado, some em todas as páginas até o fim da sessão. */
  dismissible?: boolean;
}) {
  const c = coverage(municipalities);
  const stored = useSyncExternalStore(subscribe, readClosed, () => false);
  // Se o navegador não deixar gravar, fecha só nesta página.
  const [closedHere, setClosedHere] = useState(false);
  const closed = dismissible && (stored || closedHere);
  if (!c.partial || closed) return null;
  return (
    <p
      role="note"
      className={`flex gap-2.5 rounded-xl bg-[#fff8e6] px-4 py-3 text-[15px] text-[#5c4300] ${className}`}
    >
      <Info size={18} aria-hidden className="mt-0.5 shrink-0" />
      <span className="min-w-0 flex-1">
        {c.names.length === 0 ? (
          "A base ainda está sendo carregada: por enquanto nenhum município tem dados completos."
        ) : c.names.length <= 12 ? (
          <>
            Por enquanto, só{" "}
            {c.names.length === 1
              ? "este município tem"
              : `estes ${c.names.length} municípios têm`}{" "}
            dados completos: <strong>{join(c.names)}</strong>. Os outros já
            aparecem na lista, mas ainda sem dados.
          </>
        ) : (
          <>
            Por enquanto,{" "}
            <strong>
              {c.names.length} de {c.total}
            </strong>{" "}
            municípios têm dados completos. Os outros aparecem na lista marcados
            como “sem dados ainda”.
          </>
        )}
      </span>
      {dismissible && (
        <button
          type="button"
          aria-label="Fechar aviso"
          className="-my-1 -mr-2 inline-flex size-9 shrink-0 items-center justify-center rounded-lg hover:bg-[#fdecc0]"
          onClick={() => {
            setClosedHere(true);
            try {
              sessionStorage.setItem(DISMISS_KEY, "1");
              window.dispatchEvent(new Event(DISMISS_EVENT));
            } catch {
              /* sem armazenamento: fecha só nesta página */
            }
          }}
        >
          <X size={18} aria-hidden />
        </button>
      )}
    </p>
  );
}

/** Mensagem para quando o município escolhido ainda não tem dados. */
export function NoDataYet({
  name,
  municipalities,
  noteAbove = false,
}: {
  name: string;
  municipalities: Item[];
  /** O aviso com a lista já aparece logo acima: não repete os nomes. */
  noteAbove?: boolean;
}) {
  const c = coverage(municipalities);
  return (
    <div role="status" className="rounded-2xl border border-line bg-white p-6">
      <h2 className="text-xl font-bold">Ainda não temos dados de {name}</h2>
      <p className="mt-1 text-[15px] text-muted-foreground">
        {noteAbove
          ? "Os blocos abaixo aparecem vazios até a base receber os dados dele. Para ver os gráficos agora, escolha um dos municípios do aviso acima."
          : c.names.length && c.names.length <= 12
            ? `Por enquanto, os dados completos são de ${join(c.names)}. Escolha um deles para ver os gráficos.`
            : "Escolha outro município para ver os gráficos. Os demais serão incluídos em breve."}
      </p>
    </div>
  );
}
