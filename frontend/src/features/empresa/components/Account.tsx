"use client";
import { UnavailableFeature } from "@/shared/components/UnavailableFeature";
import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FileUp, FileText, Check, ArrowUpRight } from "lucide-react";
import { PageHeader } from "@/shared/layouts/PageHeader";
import { Button } from "@/shared/ui/button";
import { Feedback, PageSkeleton } from "@/shared/components/Feedback";
import { env } from "@/shared/config/env";
import { PLAN, currency } from "@/shared/config/product";
import { useDemoStore, type Profile } from "../store";
import {
  getAccount,
  saveProfile,
  uploadDocument,
  savePreferences,
} from "../api/account";
function DemoAccount({
  mode,
}: {
  mode: "profile" | "documents" | "subscription";
}) {
  const local = useDemoStore();
  const client = useQueryClient();
  const q = useQuery({
    queryKey: ["account"],
    queryFn: getAccount,
    enabled: !env.USE_MOCK_AUTH,
  });
  if (!env.USE_MOCK_AUTH && q.isPending) return <PageSkeleton />;
  if (!env.USE_MOCK_AUTH && q.isError)
    return (
      <Feedback
        error
        title="Falha ao carregar a conta"
        description="Tente novamente."
        retry={() => void q.refetch()}
      />
    );
  const profile = env.USE_MOCK_AUTH ? local.profile : q.data?.profile;
  const documents = env.USE_MOCK_AUTH
    ? local.documents
    : (q.data?.documents ?? []);
  const paid = env.USE_MOCK_AUTH ? local.paid : (q.data?.paid ?? false);
  return (
    <>
      <PageHeader
        title={
          mode === "profile"
            ? "O ponto de partida é sua empresa."
            : mode === "documents"
              ? "Documentos em dia. Próximos passos claros."
              : "Seu acesso a novas possibilidades."
        }
        description={
          mode === "profile"
            ? "Mantenha os dados usados para identificar oportunidades relevantes."
            : mode === "documents"
              ? "Envie os documentos para análise automática. Apenas inconsistências seguem para revisão."
              : "Consulte o plano e acompanhe a situação da assinatura."
        }
      />
      {mode === "profile" && profile && <ProfileForm profile={profile} />}{" "}
      {mode === "documents" && (
        <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
          <div className="space-y-4">
            {env.USE_MOCK_AUTH &&
              documents.some((d) => d.status !== "Validado") && (
                <div className="panel p-5">
                  <p className="mb-3 text-xs text-slate-500">
                    Explore a conclusão da análise automática neste exemplo.
                  </p>
                  <Button
                    variant="outline"
                    onClick={() => {
                      local.validateDocuments();
                      toast.success("Validação automática simulada concluída.");
                    }}
                  >
                    Simular validação concluída
                  </Button>
                  <Link href="/checkout" className="text-link ml-4">
                    Ir para assinatura ↗
                  </Link>
                </div>
              )}
            <DocumentUploader
              onDone={() =>
                void client.invalidateQueries({ queryKey: ["account"] })
              }
            />
            {documents.length ? (
              documents.map((d) => (
                <div key={d.name} className="panel flex items-center gap-4 p-5">
                  <FileText size={21} className="text-blue-500" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{d.name}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {(d.size / 1024).toFixed(0)} KB
                    </p>
                  </div>
                  <span className="text-xs text-blue-600">{d.status}</span>
                </div>
              ))
            ) : (
              <p className="border-t py-8 text-sm text-slate-500">
                Nenhum documento enviado. Comece pelo comprovante cadastral da
                empresa.
              </p>
            )}
          </div>
          <aside className="border-l pl-6">
            <p className="editorial-label">COMO FUNCIONA</p>
            <ol className="process-timeline mt-6">
              <li>
                <span />
                Você envia<small>PDF, JPG ou PNG · até 10 MB</small>
              </li>
              <li>
                <span />
                Análise automática
                <small>Verificação dos dados e documentos</small>
              </li>
              <li>
                <span />
                Resultado<small>Validação ou orientação para correção</small>
              </li>
            </ol>
            {env.USE_MOCK_AUTH && (
              <p className="mt-7 text-xs leading-6 text-slate-500">
                Nesta demonstração, apenas o nome e o tamanho do arquivo ficam
                salvos no navegador. O arquivo não é armazenado.
              </p>
            )}
          </aside>
        </div>
      )}
      {mode === "subscription" && (
        <div className="grid gap-8 lg:grid-cols-[1fr_330px]">
          <div className="panel p-8">
            <p className="eyebrow">PLANO EMPRESA</p>
            <h2 className="text-3xl font-medium">{PLAN.name}</h2>
            <p className="my-7 text-4xl font-semibold">
              {currency(PLAN.monthlyPrice)}
              <span className="ml-2 text-sm font-normal text-slate-400">
                / mês
              </span>
            </p>
            <div className="border-t py-5 text-sm">
              <span className="text-slate-500">Situação </span>
              <span className="ml-3 text-blue-600">
                {paid ? "Confirmada na demonstração" : "Aguardando contratação"}
              </span>
            </div>
            <Link className="btn-primary" href="/checkout">
              {paid ? "Ver resumo do plano" : "Continuar para pagamento"}
              <ArrowUpRight size={15} />
            </Link>
          </div>
          <div className="pt-6">
            <h3 className="text-lg font-medium">Incluído no seu plano</h3>
            <ul className="mt-6 space-y-5">
              {PLAN.benefits.map((b) => (
                <li
                  key={b}
                  className="flex gap-3 text-sm leading-6 text-slate-500"
                >
                  <Check size={16} className="shrink-0 text-blue-600" />
                  {b}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
function ProfileForm({ profile }: { profile: Profile }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Profile>({ defaultValues: profile });
  const update = useDemoStore((s) => s.updateProfile);
  const mutation = useMutation({
    mutationFn: saveProfile,
    onSuccess: (data) => {
      if (env.USE_MOCK_AUTH) update(data);
      toast.success("Perfil atualizado.");
    },
    onError: () =>
      toast.error(
        "Não foi possível salvar. Verifique os dados e tente novamente.",
      ),
  });
  return (
    <form
      onSubmit={handleSubmit((data) => mutation.mutate(data))}
      className="panel max-w-4xl p-6 md:p-8"
    >
      <p className="editorial-label mb-7">IDENTIDADE EMPRESARIAL</p>
      <div className="grid gap-6 sm:grid-cols-2">
        <label className="field sm:col-span-2">
          Razão social
          <input {...register("name", { required: true, minLength: 3 })} />
          {errors.name && (
            <span className="field-error">Informe a razão social.</span>
          )}
        </label>
        <label className="field">
          CNPJ
          <input readOnly {...register("cnpj")} />
        </label>
        <label className="field">
          Porte
          <select {...register("size")}>
            <option>ME</option>
            <option>EPP</option>
            <option>Outros</option>
          </select>
        </label>
        <label className="field">
          E-mail empresarial
          <input type="email" {...register("email", { required: true })} />
        </label>
        <label className="field">
          Telefone
          <input type="tel" {...register("phone")} />
        </label>
        <label className="field">
          CNAE principal
          <input
            {...register("cnae", { required: true, pattern: /^\d{7}$/ })}
          />
          {errors.cnae && (
            <span className="field-error">Informe os 7 dígitos do CNAE.</span>
          )}
        </label>
        <label className="field">
          Estado (UF)
          <input
            maxLength={2}
            {...register("state", { required: true, minLength: 2 })}
          />
        </label>
        <label className="field sm:col-span-2">
          Município
          <input {...register("city", { required: true, minLength: 2 })} />
        </label>
      </div>
      <div className="mt-8 flex justify-end border-t pt-6">
        <Button type="submit" disabled={mutation.isPending} className="h-10">
          {mutation.isPending ? "Salvando..." : "Salvar alterações"}
        </Button>
      </div>
    </form>
  );
}
function DocumentUploader({ onDone }: { onDone: () => void }) {
  const add = useDemoStore((s) => s.addDocument);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: uploadDocument,
    onSuccess: (d) => {
      if (env.USE_MOCK_AUTH) add(d);
      setFile(null);
      toast.success(
        env.USE_MOCK_AUTH
          ? "Envio simulado registrado."
          : "Documento enviado para análise.",
      );
      onDone();
    },
    onError: () =>
      setError(
        "Não foi possível enviar o documento. Verifique o formato e tente novamente.",
      ),
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!file) return;
        setError("");
        if (file.size > 10 * 1024 * 1024) {
          setError("O arquivo deve ter até 10 MB.");
          return;
        }
        const form = new FormData();
        form.set("file", file);
        mutation.mutate(form);
      }}
      className="border border-dashed border-blue-200 bg-blue-50/40 p-7"
    >
      <FileUp className="mb-4 text-blue-500" size={26} />
      <label className="field">
        Adicionar documento
        <input
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          required
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </label>
      <p className="mt-3 text-xs text-slate-500">
        PDF, JPG ou PNG. Tamanho máximo: 10 MB.
      </p>
      {error && (
        <p role="alert" className="field-error mt-3">
          {error}
        </p>
      )}
      <Button
        type="submit"
        className="mt-5"
        disabled={!file || mutation.isPending}
      >
        {mutation.isPending
          ? "Enviando..."
          : env.USE_MOCK_AUTH
            ? "Simular envio"
            : "Enviar documento"}
      </Button>
    </form>
  );
}
function DemoSettings() {
  const digest = useDemoStore((s) => s.digest);
  const setDigest = useDemoStore((s) => s.setDigest);
  const [value, setValue] = useState(digest);
  const mutation = useMutation({
    mutationFn: savePreferences,
    onSuccess: (d) => {
      if (env.USE_MOCK_AUTH) setDigest(d.digest);
      toast.success("Preferência salva.");
    },
    onError: () => toast.error("Não foi possível salvar a preferência."),
  });
  return (
    <>
      <PageHeader
        title="Seu Atlas, do seu jeito."
        description="Ajuste as preferências da sua conta."
      />
      <section className="panel max-w-3xl p-7">
        <p className="editorial-label">COMUNICAÇÃO</p>
        <h2 className="mt-4 text-lg font-medium">Resumo de novidades</h2>
        <p className="mt-2 text-sm leading-7 text-slate-500">
          Defina sua preferência para receber atualizações relevantes da
          plataforma.
        </p>
        <label className="mt-6 flex items-center gap-3 text-sm">
          <input
            className="size-4 accent-blue-600"
            type="checkbox"
            checked={value}
            onChange={(e) => setValue(e.target.checked)}
          />
          Quero receber o resumo por e-mail
        </label>
        {env.USE_MOCK_AUTH && (
          <p className="mt-4 text-xs text-slate-400">
            Preferência demonstrativa. Nenhum e-mail é enviado.
          </p>
        )}
        <Button
          className="mt-7"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate(value)}
        >
          {mutation.isPending ? "Salvando..." : "Salvar preferência"}
        </Button>
      </section>
    </>
  );
}
export function Account(props: React.ComponentProps<typeof DemoAccount>) {
  if (!env.USE_MOCK_AUTH)
    return <UnavailableFeature title="Sua empresa no Atlas." />;
  return <DemoAccount {...props} />;
}
export function Settings() {
  if (!env.USE_MOCK_AUTH)
    return <UnavailableFeature title="Preferências e conta." />;
  return <DemoSettings />;
}
