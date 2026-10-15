import { Info } from "lucide-react";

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
    total: list.length,
  };
}

function join(names: string[]) {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

export function DataCoverageNote({
  municipalities,
  className = "",
}: {
  municipalities: Item[];
  className?: string;
}) {
  const c = coverage(municipalities);
  if (!c.partial) return null;
  return (
    <p
      role="note"
      className={`flex gap-2.5 rounded-xl bg-[#fff8e6] px-4 py-3 text-[15px] text-[#5c4300] ${className}`}
    >
      <Info size={18} aria-hidden className="mt-0.5 shrink-0" />
      <span>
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
