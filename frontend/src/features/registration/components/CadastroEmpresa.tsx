"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  Clock3,
  FileUp,
  Loader2,
  TriangleAlert,
} from "lucide-react";
import { RequisitosSenha } from "@/shared/components/RequisitosSenha";
import {
  confirmarDadosEmpresa,
  enviarDocumentoEmpresa,
  iniciarCadastroEmpresa,
  irParaPagamento,
  statusCadastroEmpresa,
} from "../cadastro-empresa";
import {
  type SituacaoDocumento,
  type StatusCadastroEmpresa,
} from "../cadastro-empresa-tipos";
import { Field, Steps, inputCls } from "./ui";

const ETAPAS = ["Conta", "Conferir dados", "Cartão CNPJ", "Pronto"];

/** Etapa da tela para cada situação do cadastro no backend. */
function etapaDo(statusCadastro: string) {
  if (statusCadastro === "RASCUNHO") return 1;
  if (
    ["DOCUMENTOS_PENDENTES", "PROCESSANDO", "CORRECAO_NECESSARIA"].includes(
      statusCadastro,
    )
  )
    return 2;
  return 3;
}

const cnpjFormatado = (cnpj: string) =>
  cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");

const SITUACAO: Record<
  SituacaoDocumento,
  { titulo: string; texto: string; cor: string }
> = {
  NAO_ENVIADO: {
    titulo: "Cartão CNPJ",
    texto: "Ainda não enviado.",
    cor: "bg-surface text-ink-3",
  },
  EM_PROCESSAMENTO: {
    titulo: "Lendo o cartão CNPJ…",
    texto: "Costuma levar menos de um minuto.",
    cor: "bg-tint text-brand",
  },
  LIDO: {
    titulo: "Cartão CNPJ recebido",
    texto: "O CNPJ confere. Aprovando o cadastro…",
    cor: "bg-success-tint text-success",
  },
  ILEGIVEL: {
    titulo: "Não conseguimos ler o CNPJ no arquivo",
    texto:
      "Envie outro, de preferência o PDF baixado da Receita, com o número da empresa visível.",
    cor: "bg-warning-tint text-warning",
  },
  REJEITADO: {
    titulo: "Arquivo recusado",
    texto: "Envie outro cartão CNPJ.",
    cor: "bg-danger-tint text-danger",
  },
};

const titulo = "text-[28px] leading-tight font-extrabold tracking-[-0.02em]";
const primario =
  "min-h-14 rounded-xl bg-ink px-6 text-[17px] font-extrabold text-white hover:bg-primary-hover disabled:bg-[#9aa9b8]";

function Alerta({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-xl bg-[#fdecec] p-3 text-[15px] font-semibold text-[#9b1c1c]"
    >
      {children}
    </p>
  );
}

/** Cadastro de empresa ligado ao backend: conta e CNPJ, dados, cartão CNPJ e aprovação. */
export function CadastroEmpresa({
  onEtapa,
}: {
  /** Avisa a página em que etapa está (depois da conta criada, não dá mais para trocar o tipo). */
  onEtapa?: (etapa: number) => void;
}) {
  const [etapa, setEtapa] = useState(0);
  useEffect(() => {
    onEtapa?.(etapa);
  }, [etapa, onEtapa]);
  const [status, setStatus] = useState<StatusCadastroEmpresa>();
  const [erro, setErro] = useState<{ message: string; field?: string }>();
  const [enviando, setEnviando] = useState(false);
  const [doc, setDoc] = useState<{ tipo: string; erro?: string }>();
  const [conta, setConta] = useState({
    responsavelNome: "",
    email: "",
    cnpj: "",
    senha: "",
    confirmarSenha: "",
  });

  const atualizar = useCallback(async () => {
    const r = await statusCadastroEmpresa();
    if (r.ok) {
      setStatus(r.data);
      setEtapa(etapaDo(r.data.statusCadastro));
    }
    return r;
  }, []);

  // Quem já começou o cadastro neste navegador volta para onde parou.
  useEffect(() => {
    let vivo = true;
    void statusCadastroEmpresa().then((r) => {
      if (!vivo || !r.ok) return;
      setStatus(r.data);
      setEtapa(etapaDo(r.data.statusCadastro));
    });
    return () => {
      vivo = false;
    };
  }, []);

  // Enquanto algum documento está sendo lido, confere de novo a cada 5 s.
  const lendo = status?.documentos.some(
    (d) => d.situacao === "EM_PROCESSAMENTO",
  );
  useEffect(() => {
    if (etapa !== 2 || !lendo) return;
    const t = setInterval(() => void atualizar(), 5_000);
    return () => clearInterval(t);
  }, [etapa, lendo, atualizar]);

  // Aprovado: renova a sessão e vai direto para o pagamento, sem novo login.
  const aprovado = status?.statusCadastro === "APROVADO";
  const [erroPagamento, setErroPagamento] = useState<string>();
  const abrirPagamento = useCallback(() => {
    setErroPagamento(undefined);
    // Só volta quando falha; no sucesso o servidor redireciona.
    void irParaPagamento().then((r) => {
      if (!r.ok) setErroPagamento(r.message);
    });
  }, []);
  useEffect(() => {
    if (!aprovado) return;
    void irParaPagamento().then((r) => {
      if (!r.ok) setErroPagamento(r.message);
    });
  }, [aprovado]);

  const cartao: SituacaoDocumento =
    status?.documentos.find((d) => d.tipo === "CARTAO_CNPJ")?.situacao ??
    "NAO_ENVIADO";
  const enviandoCartao = doc?.tipo === "CARTAO_CNPJ" && !doc.erro;
  const arquivoDoCartao = {
    type: "file" as const,
    accept: "application/pdf,image/jpeg,image/png",
    disabled: enviandoCartao,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const arquivo = e.target.files?.[0];
      e.target.value = "";
      if (arquivo) void enviarDocumento("CARTAO_CNPJ", arquivo);
    },
  };

  const campo = (k: keyof typeof conta) => ({
    value: conta[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setConta((c) => ({ ...c, [k]: e.target.value }));
      if (erro?.field === k) setErro(undefined);
    },
  });
  const erroDo = (k: keyof typeof conta) =>
    erro?.field === k ? erro.message : undefined;

  async function enviarDocumento(tipo: string, arquivo: File) {
    setDoc({ tipo });
    const form = new FormData();
    form.set("tipo", tipo);
    form.set("arquivo", arquivo);
    const r = await enviarDocumentoEmpresa(form);
    await atualizar();
    setDoc(r.ok ? undefined : { tipo, erro: r.message });
  }

  return (
    <div className="flex flex-col gap-5">
      <Steps names={ETAPAS} current={etapa} />

      {etapa === 0 && (
        <form
          // POST: se enviar antes do JS carregar, a senha não vai para o endereço.
          method="post"
          noValidate
          className="flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setEnviando(true);
            setErro(undefined);
            const r = await iniciarCadastroEmpresa(conta);
            if (r.ok) await atualizar();
            else setErro(r);
            setEnviando(false);
          }}
        >
          <div>
            <h2 className={titulo}>Criar conta de Empresa</h2>
            <p className="mt-1 text-[17px] text-ink-2">
              Os dados da empresa vêm da Receita Federal pelo CNPJ; você só
              confere.
            </p>
          </div>
          {erro && !erro.field && <Alerta>{erro.message}</Alerta>}
          <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
            <Field
              label="Nome do responsável"
              error={erroDo("responsavelNome")}
            >
              {(p) => (
                <input
                  {...p}
                  {...campo("responsavelNome")}
                  autoComplete="name"
                  className={inputCls}
                />
              )}
            </Field>
            <Field label="E-mail" error={erroDo("email")}>
              {(p) => (
                <input
                  {...p}
                  {...campo("email")}
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  className={inputCls}
                />
              )}
            </Field>
            <Field
              label="CNPJ"
              error={erroDo("cnpj")}
              hint="Só os números ou com pontos, como preferir."
              wide
            >
              {(p) => (
                <input
                  {...p}
                  {...campo("cnpj")}
                  inputMode="numeric"
                  autoComplete="off"
                  className={inputCls}
                />
              )}
            </Field>
            <Field label="Senha" error={erroDo("senha")}>
              {(p) => (
                <input
                  {...p}
                  {...campo("senha")}
                  type="password"
                  autoComplete="new-password"
                  className={inputCls}
                />
              )}
            </Field>
            <Field label="Confirmar senha" error={erroDo("confirmarSenha")}>
              {(p) => (
                <input
                  {...p}
                  {...campo("confirmarSenha")}
                  type="password"
                  autoComplete="new-password"
                  className={inputCls}
                />
              )}
            </Field>
            <div className="sm:col-span-2">
              <RequisitosSenha id="empresa-requisitos" senha={conta.senha} />
            </div>
          </div>
          <button type="submit" disabled={enviando} className={primario}>
            {enviando ? "Consultando o CNPJ…" : "Continuar"}
          </button>
        </form>
      )}

      {etapa === 1 && status && (
        <section aria-labelledby="t-dados" className="flex flex-col gap-4">
          <div>
            <h2 id="t-dados" className={titulo}>
              Confira os dados da empresa
            </h2>
            <p className="mt-1 text-[17px] text-ink-2">
              Encontramos estes dados na Receita Federal pelo CNPJ. Se algo
              estiver errado, atualize na Receita antes de seguir.
            </p>
          </div>
          <dl className="grid gap-3 rounded-2xl border border-line bg-white p-5 text-[15px] sm:grid-cols-2">
            {[
              ["Razão social", status.empresa.razaoSocial],
              ["Nome fantasia", status.empresa.nomeFantasia],
              ["CNPJ", cnpjFormatado(status.empresa.cnpj)],
              ["Situação na Receita", status.empresa.situacaoCadastral],
              [
                "Município",
                status.empresa.municipio
                  ? `${status.empresa.municipio}${status.empresa.uf ? `/${status.empresa.uf}` : ""}`
                  : null,
              ],
            ].map(([rotulo, valor]) => (
              <div key={rotulo}>
                <dt className="text-ink-3">{rotulo}</dt>
                <dd className="font-bold">{valor || "—"}</dd>
              </div>
            ))}
          </dl>
          {erro && <Alerta>{erro.message}</Alerta>}
          <button
            type="button"
            disabled={enviando}
            className={primario}
            onClick={async () => {
              setEnviando(true);
              setErro(undefined);
              const r = await confirmarDadosEmpresa();
              if (r.ok) await atualizar();
              else setErro(r);
              setEnviando(false);
            }}
          >
            {enviando ? "Confirmando…" : "Os dados estão certos"}
          </button>
        </section>
      )}

      {etapa === 2 && status && (
        <section aria-labelledby="t-doc" className="flex flex-col gap-4">
          <div>
            <h2 id="t-doc" className={titulo}>
              Envie o cartão CNPJ
            </h2>
            <p className="mt-1 text-[17px] text-ink-2">
              É o comprovante de inscrição emitido pela Receita Federal. Lemos o
              arquivo na hora e, se o CNPJ conferir, o cadastro é aprovado na
              mesma hora.
            </p>
          </div>
          {status.correcoesPendentes.map((c, i) => (
            <Alerta key={i}>
              Correção pedida: {c.motivo ?? "envie o cartão CNPJ de novo."}
            </Alerta>
          ))}

          {cartao !== "NAO_ENVIADO" && (
            <div
              role="status"
              className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4"
            >
              <span
                className={`grid size-11 shrink-0 place-items-center rounded-full ${SITUACAO[cartao].cor}`}
              >
                {cartao === "EM_PROCESSAMENTO" ? (
                  <Loader2
                    size={22}
                    aria-hidden
                    className="motion-safe:animate-spin"
                  />
                ) : cartao === "LIDO" ? (
                  <CheckCircle2 size={22} aria-hidden />
                ) : (
                  <TriangleAlert size={22} aria-hidden />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">{SITUACAO[cartao].titulo}</p>
                <p className="text-sm text-ink-3">{SITUACAO[cartao].texto}</p>
              </div>
              {(cartao === "LIDO" || cartao === "EM_PROCESSAMENTO") && (
                <label className="shrink-0 cursor-pointer text-sm font-semibold text-ink-2 underline underline-offset-4 hover:text-info has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#91b9e7]">
                  Trocar arquivo
                  <input
                    {...arquivoDoCartao}
                    className="sr-only"
                    aria-label="Trocar o cartão CNPJ"
                  />
                </label>
              )}
            </div>
          )}

          {(cartao === "NAO_ENVIADO" ||
            cartao === "ILEGIVEL" ||
            cartao === "REJEITADO") && (
            // O campo cobre a área toda: clicar ou soltar um arquivo em cima funcionam.
            <label
              className={`relative flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed bg-white px-6 py-8 text-center transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#91b9e7] ${enviandoCartao ? "border-line-mid opacity-70" : "border-line-mid hover:border-ink"}`}
            >
              <span className="grid size-12 place-items-center rounded-full bg-tint text-brand">
                {enviandoCartao ? (
                  <Loader2
                    size={24}
                    aria-hidden
                    className="motion-safe:animate-spin"
                  />
                ) : (
                  <FileUp size={24} aria-hidden />
                )}
              </span>
              <span className="text-[17px] font-bold">
                {enviandoCartao
                  ? "Enviando…"
                  : cartao === "NAO_ENVIADO"
                    ? "Escolher o arquivo"
                    : "Escolher outro arquivo"}
              </span>
              <span className="text-sm text-ink-3">
                ou arraste para cá · PDF, JPG ou PNG de até 10 MB
              </span>
              <input
                {...arquivoDoCartao}
                className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default"
                aria-label="Enviar o cartão CNPJ"
              />
            </label>
          )}

          {doc?.erro && <Alerta>{doc.erro}</Alerta>}

          <p className="text-sm text-ink-3">
            Não tem o arquivo?{" "}
            <a
              href="https://solucoes.receita.fazenda.gov.br/Servicos/cnpjreva/Cnpjreva_Solicitacao.asp"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-ink-2 underline underline-offset-4 hover:text-info"
            >
              Emita na Receita Federal
              <ExternalLink size={13} aria-hidden />
              <span className="sr-only">(abre em nova aba)</span>
            </a>
            {cartao === "EM_PROCESSAMENTO" &&
              ". Pode fechar esta página: o cadastro continua de onde parou."}
          </p>
        </section>
      )}

      {etapa === 3 && status && (
        <section
          aria-labelledby="t-fim"
          className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-white p-6"
        >
          {status.statusCadastro === "REJEITADO" ? (
            <>
              <TriangleAlert size={32} aria-hidden className="text-danger" />
              <h2 id="t-fim" className={titulo}>
                Cadastro não aprovado
              </h2>
              <p className="text-[17px] text-ink-2">
                {status.motivoRejeicao ?? "A equipe não aprovou o cadastro."} Se
                tiver dúvidas, fale com o suporte.
              </p>
            </>
          ) : status.statusCadastro === "APROVADO" ? (
            <>
              <CheckCircle2 size={32} aria-hidden className="text-success" />
              <h2 id="t-fim" className={titulo}>
                Cadastro aprovado
              </h2>
              <p className="text-[17px] text-ink-2">
                O CNPJ de{" "}
                <strong>
                  {status.empresa.razaoSocial ??
                    cnpjFormatado(status.empresa.cnpj)}
                </strong>{" "}
                conferiu. Abrindo o pagamento do plano Empresa…
              </p>
              {erroPagamento && (
                // A sessão do cadastro dura 2 h; vencida, o caminho é entrar de novo.
                <p role="alert" className="text-sm text-danger">
                  {erroPagamento}{" "}
                  <Link
                    href="/login?next=/checkout"
                    className="font-bold underline"
                  >
                    Entrar e ir para o pagamento
                  </Link>
                </p>
              )}
            </>
          ) : (
            <>
              <Clock3 size={32} aria-hidden className="text-brand" />
              <h2 id="t-fim" className={titulo}>
                Cadastro enviado para análise
              </h2>
              <p className="text-[17px] text-ink-2">
                Recebemos os dados e o cartão CNPJ de{" "}
                <strong>
                  {status.empresa.razaoSocial ??
                    cnpjFormatado(status.empresa.cnpj)}
                </strong>
                . Assim que a leitura terminar, é só entrar e assinar o plano
                Empresa.
              </p>
            </>
          )}
          {status.statusCadastro === "APROVADO" ? (
            <button
              type="button"
              onClick={abrirPagamento}
              className="ds-btn ds-btn-primary mt-1"
            >
              Ir para o pagamento
            </button>
          ) : (
            <Link href="/login" className="ds-btn ds-btn-primary mt-1">
              Ir para o login
            </Link>
          )}
        </section>
      )}
    </div>
  );
}
