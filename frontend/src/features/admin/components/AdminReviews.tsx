"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { FileText, Info } from "lucide-react";
import {
  Pagination,
  combina,
  SearchField,
  semAcento,
  usePaged,
} from "@/shared/components/ListControls";
import { PORTE, dataBR, diasAtras, haDias, horaBR } from "../demo";
import { useAdminData, useAdminStore } from "../store";
import { AdminHeader, DemoOnly, Pill, wrap } from "./ui";

const MSG_PADRAO =
  "O documento enviado está ilegível. Envie o cartão CNPJ em PDF, de preferência o baixado da Receita, ou uma foto nítida e com boa luz.";

function Reviews() {
  const d = useAdminData();
  const decidir = useAdminStore((s) => s.decidir);
  const [selId, setSelId] = useState<string | null>(null);
  const [pedindo, setPedindo] = useState(false);
  const [msg, setMsg] = useState(MSG_PADRAO);
  const [erro, setErro] = useState("");
  const [q, setQ] = useState("");
  const detalhe = useRef<HTMLElement>(null);

  // Mostra primeiro o que ainda está na fila, do mais antigo para o mais novo.
  const lista = [...d.revisoes].sort(
    (a, b) =>
      Number(!!a.decisao) - Number(!!b.decisao) ||
      a.enviado.getTime() - b.enviado.getTime(),
  );
  const atual = lista.find((r) => r.id === selId) ?? lista[0];
  const termo = semAcento(q);
  const digitos = q.replace(/\D/g, "");
  const filtrada = lista.filter(
    (r) =>
      !termo ||
      combina(`${r.empresa.nome} ${r.empresa.local}`, q) ||
      (digitos.length >= 3 &&
        r.empresa.cnpj.replace(/\D/g, "").includes(digitos)),
  );
  const paged = usePaged(filtrada, 10, q);

  if (!atual)
    return (
      <div className={wrap}>
        <AdminHeader title="Revisões de cadastro" />
        <p
          role="status"
          className="rounded-2xl border border-line bg-white p-6 text-[17px]"
        >
          Nenhum cadastro para revisar.
        </p>
      </div>
    );

  const e = atual.empresa;
  const estado = atual.decisao?.status ?? "revisao";
  const escolher = (id: string) => {
    setSelId(id);
    setPedindo(false);
    setErro("");
    setMsg(MSG_PADRAO);
    if (window.matchMedia("(max-width: 1023px)").matches)
      requestAnimationFrame(() =>
        detalhe.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
  };
  const dados: [string, string, boolean?][] = [
    ["Razão social", e.nome],
    ["CNPJ", e.cnpj, true],
    ["Município", e.local],
    ["Porte", PORTE[e.porte].label],
    ["CNAEs", atual.cnaes],
    ["E-mail", atual.email],
  ];

  return (
    <div className={wrap}>
      <AdminHeader title="Revisões de cadastro">
        Documentos que a leitura automática não conseguiu ler. O CNPJ já foi
        conferido no cadastro; aqui você só confere se o documento é da empresa
        e se está legível.
      </AdminHeader>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(300px,0.9fr)_minmax(0,1.6fr)]">
        <section
          aria-labelledby="t-fila"
          className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5"
        >
          <h2 id="t-fila" className="text-xl font-bold">
            Na fila{" "}
            <span className="font-medium text-ink-3">({d.fila.length})</span>
          </h2>
          <SearchField
            id="busca-revisao"
            value={q}
            onChange={setQ}
            placeholder="Empresa, CNPJ ou município"
          />
          {filtrada.length === 0 && (
            <p className="py-4 text-center text-[15px] text-ink-3">
              Nenhum cadastro com essa busca.
            </p>
          )}
          <ul className="flex flex-col gap-2">
            {paged.items.map((r) => {
              const on = r.id === atual.id;
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => escolher(r.id)}
                    className={`flex w-full flex-col gap-1 rounded-xl px-4 py-3.5 text-left ${on ? "border-2 border-ink bg-[#f5f9ff]" : "border border-line bg-white hover:border-[#9aa9b8]"}`}
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <strong>{r.empresa.nome}</strong>
                      <span className="text-sm whitespace-nowrap text-ink-3">
                        {haDias(diasAtras(r.enviado, d.today))}
                      </span>
                    </span>
                    <span className="text-sm text-ink-3">
                      {r.empresa.local} · {r.empresa.porte}
                    </span>
                    <span>
                      <Pill s={r.decisao?.status ?? "revisao"} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <Pagination paged={paged} label="cadastros" />
        </section>

        <section
          ref={detalhe}
          aria-labelledby="t-det"
          className="flex scroll-mt-24 flex-col gap-5 rounded-2xl border border-line bg-white p-5 md:p-7"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="t-det" className="text-2xl font-extrabold">
                {e.nome}
              </h2>
              <p className="text-[15px] text-ink-3">
                Enviado em {dataBR(atual.enviado)}, às {horaBR(atual.enviado)},
                por {atual.resp}
              </p>
            </div>
            <Pill s={estado} />
          </div>

          <div
            role="note"
            className="flex gap-3 rounded-xl bg-[#e8f0fb] px-4 py-3.5 text-[15px] text-[#0b3a80]"
          >
            <Info size={20} aria-hidden className="mt-0.5 flex-none" />
            <p>
              <strong>Por que veio para revisão:</strong> a leitura automática
              não conseguiu ler o documento. {atual.motivo}
            </p>
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <div>
              <h3 className="mb-2.5 text-[17px] font-bold">Dados informados</h3>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3.5 gap-y-2 text-[15px]">
                {dados.map(([k, v, ok]) => (
                  <div key={k} className="contents">
                    <dt className="text-ink-3">{k}</dt>
                    <dd className="font-semibold break-words">
                      {v}
                      {ok && (
                        <span className="ml-1.5 inline-flex rounded-full bg-success-tint px-2 text-sm font-bold text-success">
                          ✓ conferido
                        </span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <div>
              <h3 className="mb-2.5 text-[17px] font-bold">
                Documento enviado
              </h3>
              <div className="flex items-center gap-3 rounded-xl border border-line px-4 py-3.5">
                <span
                  aria-hidden
                  className="inline-flex h-[52px] w-11 flex-none items-center justify-center rounded-md border border-[#d5dee7] bg-[#f3f6f9] text-sm font-extrabold text-ink-3"
                >
                  {atual.arquivo.split(".").pop()?.toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold break-all">{atual.arquivo}</p>
                  <p className="text-sm text-ink-3">{atual.tamanho}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  toast.info(
                    "No ambiente de teste não há arquivo real para abrir.",
                  )
                }
                className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border-[1.5px] border-ink bg-white px-5 text-[15px] font-bold hover:bg-[#eef4fb]"
              >
                <FileText size={17} aria-hidden />
                Abrir documento
              </button>
            </div>
          </div>

          {atual.decisao ? (
            <div
              role="status"
              className="rounded-xl p-4 font-bold"
              style={{
                background:
                  atual.decisao.status === "validado" ? "#e7f5ee" : "#fef3c7",
                color:
                  atual.decisao.status === "validado" ? "#17603f" : "#6b4e00",
              }}
            >
              {atual.decisao.status === "validado"
                ? "Cadastro aprovado. A empresa já pode seguir para o pagamento."
                : "Pedido enviado. O cadastro voltou para a empresa com status Pendência, aguardando um novo documento."}
              {atual.decisao.msg && (
                <p className="mt-1.5 font-normal">
                  Mensagem enviada: “{atual.decisao.msg}”
                </p>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3 border-t border-line-soft pt-5">
              {pedindo && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="msg-empresa"
                    className="text-[15px] font-semibold"
                  >
                    Mensagem para a empresa
                  </label>
                  <textarea
                    id="msg-empresa"
                    rows={3}
                    value={msg}
                    aria-describedby="msg-ajuda"
                    aria-invalid={!!erro}
                    onChange={(ev) => {
                      setMsg(ev.target.value);
                      setErro("");
                    }}
                    className="resize-y rounded-lg border border-line-mid px-3.5 py-3 text-base"
                  />
                  <p
                    id="msg-ajuda"
                    className={`text-sm ${erro ? "font-semibold text-danger" : "text-ink-3"}`}
                  >
                    {erro ||
                      "O cadastro volta para a empresa com o status Pendência, pedindo um novo arquivo."}
                  </p>
                </div>
              )}
              <div className="flex flex-wrap gap-2.5">
                {pedindo ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (msg.trim().length < 10)
                          return setErro(
                            "Escreva o que a empresa precisa corrigir.",
                          );
                        decidir(atual.id, {
                          status: "pendencia",
                          msg: msg.trim(),
                          em: new Date().toISOString(),
                        });
                        setPedindo(false);
                        toast.success("Pedido enviado para a empresa.");
                      }}
                      className="inline-flex min-h-12 items-center rounded-lg bg-ink px-5 text-[15px] font-bold text-white hover:bg-primary-hover"
                    >
                      Enviar pedido
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPedindo(false);
                        setErro("");
                      }}
                      className="inline-flex min-h-12 items-center rounded-lg border-[1.5px] border-ink bg-white px-5 text-[15px] font-bold hover:bg-[#eef4fb]"
                    >
                      Cancelar
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        decidir(atual.id, {
                          status: "validado",
                          em: new Date().toISOString(),
                        });
                        toast.success("Cadastro aprovado.");
                      }}
                      className="inline-flex min-h-12 items-center rounded-lg bg-ink px-5 text-[15px] font-bold text-white hover:bg-primary-hover"
                    >
                      Aprovar cadastro
                    </button>
                    <button
                      type="button"
                      onClick={() => setPedindo(true)}
                      className="inline-flex min-h-12 items-center rounded-lg border-[1.5px] border-ink bg-white px-5 text-[15px] font-bold hover:bg-[#eef4fb]"
                    >
                      Pedir novo documento
                    </button>
                  </>
                )}
              </div>
              <p className="text-sm text-ink-3">
                Ao aprovar, o cadastro fica Validado e a empresa segue para o
                pagamento.
              </p>
            </div>
          )}
        </section>
      </div>
      {d.fila.length === 0 && (
        <p className="text-[15px] text-ink-3">
          A fila está vazia.{" "}
          <Link
            href="/admin/empresas"
            className="font-bold underline underline-offset-4"
          >
            Ver todas as empresas
          </Link>
        </p>
      )}
    </div>
  );
}

export function AdminReviews() {
  return (
    <DemoOnly title="Revisões de cadastro">
      <Reviews />
    </DemoOnly>
  );
}
