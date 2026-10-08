"use client";
import { UnavailableFeature } from "@/shared/components/UnavailableFeature";
import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  X,
  Search,
} from "lucide-react";
import { PageHeader } from "@/shared/layouts/PageHeader";
import { Feedback, PageSkeleton } from "@/shared/components/Feedback";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/shared/ui/sheet";
import { getAdminWorkspace, reviewCompany, updateUser } from "../api/workspace";
import type { AdminCompany } from "../fixtures";
import { useDemoStore } from "@/features/empresa/store";
import { env } from "@/shared/config/env";
import { dateLabel, currency, PLAN } from "@/shared/config/product";
function DemoAdminDashboard({
  mode = "overview",
}: {
  mode?: "overview" | "reviews" | "companies" | "users" | "subscriptions";
}) {
  const q = useQuery({ queryKey: ["admin"], queryFn: getAdminWorkspace });
  const client = useQueryClient();
  const reviews = useDemoStore((s) => s.reviews);
  const audit = useDemoStore((s) => s.audit);
  const saveReview = useDemoStore((s) => s.review);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<AdminCompany | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [userStates, setUserStates] = useState<Record<string, string>>({});
  const mutation = useMutation({
    mutationFn: reviewCompany,
    onSuccess: (data) => {
      if (env.USE_MOCK_AUTH) saveReview(data.id, data.status, data.reason);
      void client.invalidateQueries({ queryKey: ["admin"] });
      toast.success(
        env.USE_MOCK_AUTH
          ? "Revisão simulada registrada."
          : "Revisão registrada.",
      );
      setSelected(null);
      setReason("");
    },
    onError: () =>
      setError("Não foi possível registrar a revisão. Tente novamente."),
  });
  const userMutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: "Ativo" | "Suspenso";
    }) => updateUser(id, status),
    onSuccess: (data) => {
      if (env.USE_MOCK_AUTH)
        setUserStates((s) => ({ ...s, [data.id]: data.status }));
      void client.invalidateQueries({ queryKey: ["admin"] });
      toast.success("Situação do usuário atualizada.");
    },
    onError: () => toast.error("Não foi possível atualizar o usuário."),
  });
  if (q.isPending) return <PageSkeleton />;
  if (q.isError)
    return (
      <Feedback
        error
        title="Não foi possível carregar a operação"
        description="Tente novamente para visualizar as pendências."
        retry={() => void q.refetch()}
      />
    );
  const all = q.data.companies.map((c) => ({
    ...c,
    status: env.USE_MOCK_AUTH ? (reviews[c.id] ?? c.status) : c.status,
  }));
  const pending = all.filter((c) =>
    ["Revisão manual", "Aguardando correção"].includes(c.status),
  );
  const companies = (mode === "reviews" ? pending : all).filter(
    (c) =>
      (!statusFilter || c.status === statusFilter) &&
      [c.name, c.cnpj, c.city]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const titles = {
    overview: "O que precisa da sua atenção.",
    reviews: "Cada exceção, um próximo passo.",
    companies: "Empresas conectadas ao Atlas.",
    users: "Pessoas e permissões.",
    subscriptions: "Acompanhe os acessos.",
  };
  const submitReview = (status: string) => {
    if (reason.trim().length < 10) {
      setError("Descreva a justificativa com pelo menos 10 caracteres.");
      return;
    }
    if (selected) mutation.mutate({ id: selected.id, status, reason });
  };
  return (
    <>
      <PageHeader
        title={titles[mode]}
        description={
          mode === "overview"
            ? "Uma leitura da operação, começando pelas situações que exigem intervenção."
            : "Gerencie a plataforma com contexto e rastreabilidade."
        }
      />
      {mode === "overview" && (
        <>
          <div className="admin-brief">
            <div className="admin-issue">
              <span className="editorial-label !text-amber-700">
                EXCEÇÕES EM ABERTO
              </span>
              <strong>{String(pending.length).padStart(2, "0")}</strong>
              <p>
                situações precisam
                <br />
                de um olhar humano.
              </p>
              <Link className="text-link mt-5" href="/admin/revisoes">
                Abrir fila de revisão
                <ArrowUpRight size={15} />
              </Link>
            </div>
            <div className="admin-automation">
              <CheckCircle2 size={23} className="text-emerald-600" />
              <h2 className="mt-5 text-xl font-medium">
                A validação automática
                <br />
                cuida do fluxo principal.
              </h2>
              <p className="mt-4 max-w-lg text-sm leading-7 text-slate-500">
                Intervenha quando houver inconsistências. Empresas com dados
                válidos seguem para a próxima etapa sem aprovação manual.
              </p>
              <div className="mt-6 flex flex-wrap gap-8 border-t pt-5">
                <span className="text-xs text-slate-500">
                  <b className="mr-2 text-xl text-slate-800">
                    {
                      all.filter((c) => c.status === "Validado automaticamente")
                        .length
                    }
                  </b>
                  validações automáticas
                </span>
                <span className="text-xs text-slate-500">
                  <b className="mr-2 text-xl text-slate-800">{all.length}</b>
                  empresas na base
                </span>
              </div>
            </div>
          </div>
          <div className="mb-6 mt-9 flex items-center justify-between">
            <h2 className="text-lg font-medium">Prioridades da operação</h2>
            <Link href="/admin/revisoes" className="text-xs text-blue-600">
              Ver fila completa ↗
            </Link>
          </div>
          <div className="exception-list">
            {pending.map((c, i) => (
              <button
                key={c.id}
                onClick={() => {
                  setSelected(c);
                  setError("");
                  setReason("");
                }}
                className="exception-row"
              >
                <span className="font-mono text-xs text-slate-400">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <AlertTriangle size={18} className="shrink-0 text-amber-600" />
                <span className="flex-1 text-left">
                  <strong className="text-sm font-medium">{c.name}</strong>
                  <span className="mt-2 block text-xs text-slate-500">
                    {c.reason}
                  </span>
                </span>
                <span className="hidden text-xs text-amber-700 sm:block">
                  {c.status}
                </span>
                <ArrowUpRight size={17} />
              </button>
            ))}
          </div>
          <div className="mt-10 border-t pt-7">
            <p className="editorial-label">
              REGISTRO DE ATIVIDADE{" "}
              {env.USE_MOCK_AUTH ? "· NESTE NAVEGADOR" : ""}
            </p>
            {audit.length ? (
              audit.slice(0, 6).map((a, i) => (
                <div key={i} className="flex gap-5 border-b py-4 text-xs">
                  <span className="shrink-0 text-slate-400">
                    {new Date(a.time).toLocaleTimeString("pt-BR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span>{a.text}</span>
                </div>
              ))
            ) : (
              <p className="mt-4 text-xs text-slate-500">
                As revisões realizadas nesta demonstração aparecerão aqui.
              </p>
            )}
          </div>
        </>
      )}
      {mode !== "overview" && (
        <>
          <div className="mb-5 flex flex-wrap gap-3">
            <div className="relative min-w-60 flex-1">
              <Search
                size={16}
                className="absolute top-3 left-3 text-slate-400"
              />
              <Input
                className="h-10 bg-white pl-10"
                aria-label="Buscar registros"
                placeholder="Buscar por nome, e-mail ou identificação..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {(mode === "companies" || mode === "reviews") && (
              <select
                aria-label="Filtrar situação"
                className="filter-select !w-auto"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">Todas as situações</option>
                {[...new Set(all.map((c) => c.status))].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            )}
          </div>
          {mode === "users" ? (
            <div className="panel overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Usuário</th>
                    <th>Perfil</th>
                    <th>Situação</th>
                    <th>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {q.data.users
                    .filter((u) =>
                      (u.name + u.email)
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                    )
                    .map((u) => {
                      const status = userStates[u.id] ?? u.status;
                      return (
                        <tr key={u.id}>
                          <td>
                            <strong className="text-slate-800">{u.name}</strong>
                            <small className="mt-1 block">{u.email}</small>
                          </td>
                          <td>{u.role}</td>
                          <td>{status}</td>
                          <td>
                            {u.role !== "Administrador" ? (
                              <Button
                                variant="outline"
                                disabled={userMutation.isPending}
                                onClick={() =>
                                  userMutation.mutate({
                                    id: u.id,
                                    status:
                                      status === "Ativo" ? "Suspenso" : "Ativo",
                                  })
                                }
                              >
                                {status === "Ativo"
                                  ? "Suspender acesso"
                                  : "Reativar acesso"}
                              </Button>
                            ) : (
                              <span className="text-xs text-slate-400">
                                Acesso administrativo
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          ) : companies.length ? (
            <div className="panel overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Empresa</th>
                    <th>Localidade</th>
                    <th>{mode === "subscriptions" ? "Plano" : "Porte"}</th>
                    <th>Situação</th>
                    <th>
                      {mode === "subscriptions" ? "Mensalidade" : "Detalhes"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {companies.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <strong className="text-slate-800">{c.name}</strong>
                        <small className="mt-1 block font-mono text-[10px]">
                          {c.cnpj}
                        </small>
                      </td>
                      <td>{c.city}</td>
                      <td>{mode === "subscriptions" ? PLAN.name : c.size}</td>
                      <td>
                        <span
                          className={
                            c.status.startsWith("Validado")
                              ? "text-emerald-700"
                              : "text-amber-700"
                          }
                        >
                          {mode === "subscriptions" ? c.subscription : c.status}
                        </span>
                      </td>
                      <td>
                        {mode === "subscriptions" ? (
                          currency(PLAN.monthlyPrice)
                        ) : (
                          <Button
                            variant="ghost"
                            onClick={() => {
                              setSelected(c);
                              setReason("");
                              setError("");
                            }}
                          >
                            Analisar
                            <ArrowUpRight size={14} />
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Feedback
              title="Nenhum registro encontrado"
              description="Ajuste a pesquisa para visualizar outros registros."
              retry={() => {
                setSearch("");
                setStatusFilter("");
              }}
            />
          )}
        </>
      )}
      <Sheet
        open={!!selected}
        onOpenChange={(open) => {
          if (!open && !mutation.isPending) setSelected(null);
        }}
      >
        <SheetContent className="overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>Análise da empresa</SheetTitle>
            <SheetDescription>
              Revise a exceção com base nos documentos e dados disponíveis.
            </SheetDescription>
          </SheetHeader>
          {selected && (
            <div className="px-6 pb-7">
              <span className="editorial-label">{selected.id}</span>
              <h2 className="mt-3 text-2xl font-semibold">{selected.name}</h2>
              <p className="mt-2 text-xs text-slate-500">
                {selected.cnpj} · {selected.city}
              </p>
              <div className="my-7 border-l-2 border-amber-400 bg-amber-50 p-4">
                <p className="text-xs font-semibold text-amber-800">
                  {selected.status}
                </p>
                <p className="mt-2 text-sm leading-6 text-amber-700">
                  {selected.reason}
                </p>
              </div>
              <dl className="space-y-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Enviado em</dt>
                  <dd>{dateLabel(selected.date)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Porte</dt>
                  <dd>{selected.size}</dd>
                </div>
              </dl>
              <p className="mt-6 text-xs leading-6 text-slate-500">
                {env.USE_MOCK_AUTH
                  ? "Os documentos desta empresa são demonstrativos. Nenhum arquivo real foi fornecido."
                  : "Consulte a documentação associada antes de concluir a análise."}
              </p>
              {!selected.status.startsWith("Validado") && (
                <>
                  <label className="field mt-7">
                    Justificativa da revisão
                    <textarea
                      rows={4}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Registre o motivo da decisão ou a correção necessária."
                    />
                  </label>
                  {error && (
                    <p role="alert" className="field-error mt-3">
                      {error}
                    </p>
                  )}
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Button
                      disabled={mutation.isPending}
                      onClick={() => submitReview("Validado manualmente")}
                    >
                      <CheckCircle2 size={14} />
                      {mutation.isPending
                        ? "Registrando..."
                        : "Validar exceção"}
                    </Button>
                    <Button
                      variant="outline"
                      disabled={mutation.isPending}
                      onClick={() => submitReview("Aguardando correção")}
                    >
                      <X size={14} />
                      Solicitar correção
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
export function AdminDashboard(
  props: React.ComponentProps<typeof DemoAdminDashboard>,
) {
  if (!env.USE_MOCK_AUTH)
    return (
      <UnavailableFeature
        title="Seu ambiente de administração."
        description="A gestão de empresas e as revisões ainda não estão disponíveis nesta versão do serviço."
      />
    );
  return <DemoAdminDashboard {...props} />;
}
