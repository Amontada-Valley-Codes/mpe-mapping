"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check } from "lucide-react";
import { env } from "@/shared/config/env";
import { AccountCard as Card } from "@/features/billing/components/GestorAccount";
import { getAlerts, getTags, saveAlerts, saveTags } from "../api/conta";
import { ETIQUETAS, LIMITE_ETIQUETAS } from "../etiquetas";
import { useDemoStore, type AlertPrefs } from "../store";

const mock = env.USE_MOCK_AUTH;

/** O que a empresa vende, numa lista fechada. Ajuda a achar oportunidades. */
export function EtiquetasCard() {
  const localTags = useDemoStore((s) => s.tags);
  const setLocalTags = useDemoStore((s) => s.setTags);
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["empresa-tags"],
    queryFn: getTags,
    enabled: !mock,
  });
  const mutation = useMutation({
    mutationFn: saveTags,
    onSuccess: (info) => {
      if (mock) setLocalTags(info.selecionadas);
      else client.setQueryData(["empresa-tags"], info);
    },
    onError: (e) => toast.error(e.message || "Não foi possível salvar."),
  });
  const selected = mock ? localTags : (query.data?.selecionadas ?? []);
  const options = mock ? ETIQUETAS : (query.data?.disponiveis ?? []);
  const limit = mock ? LIMITE_ETIQUETAS : (query.data?.limite ?? LIMITE_ETIQUETAS);
  const full = selected.length >= limit;

  const toggle = (tag: string) =>
    mutation.mutate(
      selected.includes(tag)
        ? selected.filter((t) => t !== tag)
        : [...selected, tag],
    );

  return (
    <Card
      id="t-etiquetas"
      title="O que sua empresa vende"
      description={`Escolha até ${limit} etiquetas. Elas ajudam a mostrar as oportunidades certas.`}
    >
      {!mock && query.isPending ? (
        <div role="status" aria-label="Carregando etiquetas" className="h-24 animate-pulse rounded-xl bg-canvas" />
      ) : !mock && query.isError ? (
        <p role="alert" className="text-[15px]">
          Não foi possível carregar as etiquetas.{" "}
          <button type="button" className="inline-flex min-h-11 items-center font-semibold underline" onClick={() => void query.refetch()}>
            Tentar novamente
          </button>
        </p>
      ) : (
        <>
          <ul className="flex flex-wrap gap-2" aria-label="Etiquetas">
            {options.map((tag) => {
              const on = selected.includes(tag);
              return (
                <li key={tag}>
                  <button
                    type="button"
                    aria-pressed={on}
                    disabled={mutation.isPending || (!on && full)}
                    onClick={() => toggle(tag)}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-[15px] font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${on ? "border-ink bg-ink text-white" : "border-[#c9d5e0] bg-white text-[#22394a] hover:border-ink"}`}
                  >
                    {on && <Check size={15} aria-hidden />}
                    {tag}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {selected.length} de {limit} escolhidas
            {full && " · tire uma para escolher outra"}
          </p>
        </>
      )}
    </Card>
  );
}

const FREQ: { k: AlertPrefs["frequencia"]; name: string; note: string }[] = [
  { k: "DIARIA", name: "Todo dia", note: "Um e-mail por dia com as novas oportunidades" },
  { k: "SEMANAL", name: "Toda semana", note: "Um resumo na segunda-feira" },
  { k: "DESLIGADA", name: "Não enviar", note: "Você vê tudo só no painel" },
];

/** Frequência do resumo e avisos de prazo das acompanhadas. */
export function AlertasCard({ email }: { email?: string }) {
  const localAlerts = useDemoStore((s) => s.alerts);
  const setLocalAlerts = useDemoStore((s) => s.setAlerts);
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["empresa-alerts"],
    queryFn: getAlerts,
    enabled: !mock,
  });
  const mutation = useMutation({
    mutationFn: saveAlerts,
    onSuccess: (prefs) => {
      if (mock) setLocalAlerts(prefs);
      else client.setQueryData(["empresa-alerts"], prefs);
      toast.success("Preferências salvas.");
    },
    onError: () => toast.error("Não foi possível salvar as preferências."),
  });
  const prefs = mock ? localAlerts : query.data;
  const save = (next: Partial<AlertPrefs>) =>
    prefs && mutation.mutate({ ...prefs, ...next });

  return (
    <Card
      id="t-pref"
      title="Alertas por e-mail"
      description={email ? `Os e-mails vão para ${email}.` : undefined}
    >
      {!prefs ? (
        query.isError ? (
          <p role="alert" className="text-[15px]">
            Não foi possível carregar as preferências.{" "}
            <button type="button" className="inline-flex min-h-11 items-center font-semibold underline" onClick={() => void query.refetch()}>
              Tentar novamente
            </button>
          </p>
        ) : (
          <div role="status" aria-label="Carregando preferências" className="h-32 animate-pulse rounded-xl bg-canvas" />
        )
      ) : (
        <>
          <fieldset className="grid gap-3 sm:grid-cols-3" disabled={mutation.isPending}>
            <legend className="mb-2 text-[15px] font-semibold">Novas oportunidades</legend>
            {FREQ.map((f) => (
              <label
                key={f.k}
                className={`flex cursor-pointer flex-col gap-1 rounded-xl border p-4 ${prefs.frequencia === f.k ? "border-2 border-ink" : "border-[#c9d5e0]"}`}
              >
                <span className="flex items-center gap-2 text-[15px] font-bold">
                  <input
                    type="radio"
                    name="frequencia"
                    checked={prefs.frequencia === f.k}
                    onChange={() => save({ frequencia: f.k })}
                    className="size-4 accent-[#001e2d]"
                  />
                  {f.name}
                </span>
                <span className="pl-6 text-sm text-muted-foreground">{f.note}</span>
              </label>
            ))}
          </fieldset>
          <fieldset className="flex flex-col gap-3" disabled={mutation.isPending}>
            <legend className="mb-2 text-[15px] font-semibold">Prazo das oportunidades que você acompanha</legend>
            {(
              [
                ["aviso3Dias", "Avisar 3 dias antes do prazo"],
                ["aviso1Dia", "Avisar 1 dia antes do prazo"],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
                <input
                  type="checkbox"
                  checked={prefs[k]}
                  onChange={(e) => save({ [k]: e.target.checked })}
                  className="size-5 accent-[#001e2d]"
                />
                {label}
              </label>
            ))}
          </fieldset>
          <p className="text-sm text-muted-foreground">
            O envio dos e-mails entra junto com a integração de e-mail do Atlas.
          </p>
        </>
      )}
    </Card>
  );
}
