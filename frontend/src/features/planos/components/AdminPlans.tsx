"use client";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight, ChevronLeft, TrendingDown, TrendingUp } from "lucide-react";
import { currency } from "@/shared/config/product";
import { changePlanPrice, getAdminPlan, getAdminPlans } from "../api";
import { AVISO_AUMENTO_DIAS, parsePrice, priceChangeEffect, type CodigoPlano } from "../rules";
import type { AlteracaoPreco } from "../types";

const date = (iso: string) => new Date(iso).toLocaleDateString("pt-BR");

function Gateway({ status }: { status: AlteracaoPreco["statusGateway"] }) {
  return status === "CONFIRMADO" ? (
    <span className="rounded-full bg-[#e7f5ee] px-2.5 py-0.5 text-sm font-bold text-[#17603f]">Mercado Pago confirmou</span>
  ) : (
    <span className="rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-sm font-bold text-[#6b4e00]">Mercado Pago não configurado</span>
  );
}

/** Lista dos planos com o preço atual. */
export function AdminPlans() {
  const query = useQuery({ queryKey: ["admin-plans"], queryFn: getAdminPlans });
  return (
    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-6">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">Planos e preços</h1>
        <p className="text-[17px] text-[#22394a]">
          O preço que você define aqui aparece na landing, no cadastro e no checkout, e é enviado ao Mercado Pago.
        </p>
      </header>
      {query.isPending ? (
        <div role="status" aria-label="Carregando planos" className="h-40 animate-pulse rounded-2xl bg-white" />
      ) : query.isError ? (
        <p role="alert" className="rounded-2xl border border-line bg-white p-6 text-[15px]">
          Não foi possível carregar os planos.
        </p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {query.data.map((p) => (
            <li key={p.codigo} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-6">
              <p className="text-sm font-semibold text-muted-foreground">{p.codigo === "GESTOR" ? "Prefeituras e órgãos" : "Micro e pequenas empresas"}</p>
              <h2 className="text-xl font-bold">{p.nome}</h2>
              <p>
                <strong className="text-3xl font-extrabold tabular-nums">{currency(p.precoMensal)}</strong>
                <span className="text-muted-foreground"> /mês</span>
              </p>
              <p className="text-sm text-muted-foreground">Atualizado em {date(p.atualizadoEm)}</p>
              <Link
                href={`/admin/planos/${p.codigo.toLowerCase()}`}
                className="inline-flex min-h-11 items-center gap-1.5 self-start font-semibold underline-offset-4 hover:underline"
              >
                Alterar preço e ver histórico <ArrowRight size={16} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Um plano: novo preço com o efeito explicado antes de confirmar, e histórico. */
export function AdminPlanDetail({ codigo }: { codigo: CodigoPlano }) {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["admin-plan", codigo], queryFn: () => getAdminPlan(codigo) });
  const [input, setInput] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const change = useMutation({
    mutationFn: () => changePlanPrice(codigo, input),
    onSuccess: (r) => {
      if (!r.ok) {
        setError(r.message);
        setConfirming(false);
        return;
      }
      setInput("");
      setConfirming(false);
      setError(undefined);
      void client.invalidateQueries({ queryKey: ["admin-plan", codigo] });
      void client.invalidateQueries({ queryKey: ["admin-plans"] });
      void client.invalidateQueries({ queryKey: ["public-plans"] });
      toast.success(`Preço alterado para ${currency(r.alteracao.precoNovo)}.`);
    },
    onError: () => setError("Não foi possível alterar o preço."),
  });

  if (query.isPending)
    return <div role="status" aria-label="Carregando plano" className="h-60 animate-pulse rounded-2xl bg-white" />;
  if (query.isError)
    return <p role="alert" className="text-[15px]">Não foi possível carregar o plano.</p>;

  const { plano, historico } = query.data;
  const novo = parsePrice(input);
  const effect = novo !== null ? priceChangeEffect(plano.precoMensal, novo) : null;

  return (
    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-6">
      <nav aria-label="Caminho" className="text-sm">
        <Link href="/admin/planos" className="inline-flex items-center gap-1 font-semibold text-[#0b5cd5] hover:underline">
          <ChevronLeft size={16} aria-hidden /> Planos e preços
        </Link>
      </nav>
      <header className="flex flex-col gap-1">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">{plano.nome}</h1>
        <p className="text-[17px] text-[#22394a]">
          Preço atual: <strong className="tabular-nums">{currency(plano.precoMensal)}</strong> por mês
        </p>
      </header>

      <section aria-labelledby="t-novo" className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 md:p-7">
        <h2 id="t-novo" className="text-xl font-bold">Novo preço</h2>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setError(undefined);
            if (!effect) return;
            if (!confirming) setConfirming(true);
            else change.mutate();
          }}
        >
          <label className="flex max-w-[260px] flex-col gap-1.5 text-sm font-semibold">
            Preço mensal (R$)
            <input
              inputMode="decimal"
              placeholder={plano.precoMensal.toFixed(2).replace(".", ",")}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setConfirming(false);
              }}
              aria-invalid={input !== "" && novo === null}
              aria-describedby="preco-ajuda"
              className="h-12 rounded-[10px] border border-[#a9b8c6] bg-white px-3 text-lg tabular-nums outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/20"
            />
          </label>
          <p id="preco-ajuda" className="text-sm text-muted-foreground">
            {input !== "" && novo === null
              ? "Use um valor como 54,90."
              : input !== "" && novo !== null && !effect
                ? "É o mesmo preço de hoje."
                : `Redução vale para todos na hora. Aumento vale na hora para novas assinaturas e, para quem já assina, depois de um aviso por e-mail (${AVISO_AUMENTO_DIAS} dias).`}
          </p>

          {effect && novo !== null && (
            <div className="flex flex-col gap-2 rounded-xl bg-canvas p-4 text-[15px]" aria-live="polite">
              <p className="flex items-center gap-2 font-bold">
                {effect.tipo === "REDUCAO" ? <TrendingDown size={18} aria-hidden className="text-[#17603f]" /> : <TrendingUp size={18} aria-hidden className="text-[#a86a00]" />}
                {currency(plano.precoMensal)} → {currency(novo)} ({effect.tipo === "REDUCAO" ? "redução" : "aumento"})
              </p>
              <p><strong>Novas assinaturas:</strong> {effect.novos}</p>
              <p><strong>Quem já assina:</strong> {effect.atuais}</p>
              <p className="text-muted-foreground">O site só muda depois que o Mercado Pago confirmar.</p>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-xl bg-[#fdecec] p-3 text-[15px] font-semibold text-[#9b1c1c]">{error}</p>
          )}

          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={!effect || change.isPending} className="ds-btn ds-btn-primary">
              {change.isPending ? "Enviando ao Mercado Pago…" : confirming ? "Confirmar alteração" : "Revisar alteração"}
            </button>
            {confirming && (
              <button type="button" className="ds-btn ds-btn-outline" onClick={() => setConfirming(false)}>
                Cancelar
              </button>
            )}
          </div>
        </form>
      </section>

      <section aria-labelledby="t-hist" className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 md:p-7">
        <h2 id="t-hist" className="text-xl font-bold">Histórico</h2>
        {historico.length === 0 ? (
          <p className="text-[15px] text-muted-foreground">Nenhuma alteração de preço ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-line text-sm text-muted-foreground">
                  <th scope="col" className="py-3 pr-3 font-semibold">Data</th>
                  <th scope="col" className="py-3 pr-3 font-semibold">De → para</th>
                  <th scope="col" className="py-3 pr-3 font-semibold">Quem já assina paga a partir de</th>
                  <th scope="col" className="py-3 pr-3 font-semibold">Mercado Pago</th>
                  <th scope="col" className="py-3 font-semibold">Por</th>
                </tr>
              </thead>
              <tbody>
                {historico.map((h) => (
                  <tr key={h.id} className="border-b border-[#eef2f6] last:border-0">
                    <td className="py-3 pr-3 whitespace-nowrap">{date(h.criadoEm)}</td>
                    <td className="py-3 pr-3 whitespace-nowrap tabular-nums">
                      {currency(h.precoAnterior)} → <strong>{currency(h.precoNovo)}</strong>
                    </td>
                    <td className="py-3 pr-3">{h.tipo === "REDUCAO" ? "Na hora" : date(h.aplicaAssinantesEm)}</td>
                    <td className="py-3 pr-3"><Gateway status={h.statusGateway} /></td>
                    <td className="py-3">{h.autorNome}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
