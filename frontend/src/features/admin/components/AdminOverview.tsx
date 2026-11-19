"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, RefreshCw } from "lucide-react";
import { env } from "@/shared/config/env";
import { TOTAL_MUNICIPIOS_CE } from "@/shared/config/municipios";
import { int } from "@/features/analytics/gestor-contracts";
import {
  getDataBaseSummary,
  getPlatformStatus,
  type ServiceState,
} from "../api/status";
import {
  PERFIL,
  brl,
  dataBR,
  diasAtras,
  haDias,
  horaBR,
  plural,
  type Cadastro,
} from "../demo";
import { useAdminData } from "../store";
import { useContagemEmpresas, useTotaisUsuarios } from "../hooks";
import { AdminHeader, Card, Pill, td, th, wrap } from "./ui";

const ESTADO: Record<
  ServiceState,
  { txt: string; dot: string; bg: string; fg: string }
> = {
  ok: { txt: "No ar", dot: "#17a35c", bg: "#e7f5ee", fg: "#17603f" },
  fora: { txt: "Fora do ar", dot: "#d93025", bg: "#fde8e7", fg: "#9b1c14" },
  desconhecido: {
    txt: "Sem resposta",
    dot: "#9aa9b8",
    bg: "#eef2f6",
    fg: "#3d5466",
  },
};

/** Usuários por perfil e empresas pela situação do cadastro (rotas /admin/usuarios e /admin/cadastros). */
function Contas() {
  const totais = useTotaisUsuarios();
  const cadastros = useContagemEmpresas();
  const linhas: { rotulo: string; valor: number; href: string }[] = totais
    ? [
        { rotulo: "Empresas", valor: totais.empresa, href: "/admin/usuarios" },
        { rotulo: "Gestores Públicos", valor: totais.gestor, href: "/admin/usuarios" },
        { rotulo: "Contas grátis", valor: totais.gratis, href: "/admin/usuarios" },
        { rotulo: "Administradores", valor: totais.admin, href: "/admin/usuarios" },
      ]
    : [];
  return (
    <Card
      id="t-contas"
      title="Contas"
      description={
        totais ? `${int(totais.todos)} usuários no Atlas` : "Usuários e cadastros"
      }
    >
      {!totais ? (
        <div role="status" aria-label="Carregando" className="h-[136px] animate-pulse rounded-xl bg-surface" />
      ) : (
        <div className="flex flex-col gap-5">
          <ul className="grid grid-cols-2 gap-3">
            {linhas.map((l) => (
              <li key={l.rotulo}>
                <Link
                  href={l.href}
                  className="flex flex-col rounded-xl border border-line p-3.5 hover:border-ink"
                >
                  <span className="text-[26px] leading-tight font-extrabold tabular-nums">
                    {int(l.valor)}
                  </span>
                  <span className="text-[15px] text-ink-3">{l.rotulo}</span>
                </Link>
              </li>
            ))}
          </ul>
          {cadastros && (
            <p className="text-[15px] text-ink-2">
              Cadastros de empresa:{" "}
              <Link href="/admin/empresas?cadastro=validado" className="font-bold underline underline-offset-4">
                {int(cadastros.validado)} validados
              </Link>
              {" · "}
              <Link href="/admin/empresas?cadastro=pendencia" className="font-bold underline underline-offset-4">
                {int(cadastros.pendencia)} em andamento
              </Link>
            </p>
          )}
        </div>
      )}
    </Card>
  );
}

function Servicos() {
  const q = useQuery({
    queryKey: ["admin", "status"],
    queryFn: () => getPlatformStatus(),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const linhas = q.data
    ? [
        {
          nome: "Backend",
          nota: `${q.data.backend.host} · login e painel`,
          estado: q.data.backend.estado,
        },
        {
          nome: "API de dados",
          nota: "Análises e gráficos, consultada pelo backend",
          estado: q.data.dados.estado,
        },
      ]
    : [];
  return (
    <Card
      id="t-serv"
      title="Serviços"
      description={
        q.data
          ? `Situação das duas APIs · verificado às ${horaBR(new Date(q.data.verificadoEm))}`
          : "Situação das duas APIs"
      }
    >
      {q.isPending ? (
        <div
          role="status"
          aria-label="Verificando"
          className="h-[136px] animate-pulse rounded-xl bg-surface"
        />
      ) : q.isError ? (
        <p role="alert" className="text-[15px] text-[#9b1c14]">
          Não foi possível fazer a verificação.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {linhas.map((s) => {
            const e = ESTADO[s.estado];
            return (
              <li
                key={s.nome}
                className="flex items-center gap-3 rounded-xl bg-surface px-4 py-3.5"
              >
                <span
                  aria-hidden
                  className="size-2.5 flex-none rounded-full"
                  style={{ background: e.dot }}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{s.nome}</p>
                  <p className="text-sm break-words text-ink-3">{s.nota}</p>
                </div>
                <span
                  className="rounded-full px-2.5 py-0.5 text-sm font-bold whitespace-nowrap"
                  style={{ background: e.bg, color: e.fg }}
                >
                  {e.txt}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <button
        type="button"
        onClick={() => void q.refetch()}
        disabled={q.isFetching}
        className="inline-flex min-h-12 items-center gap-2 self-start rounded-lg border-[1.5px] border-ink bg-white px-5 text-[15px] font-bold hover:bg-[#eef4fb] disabled:opacity-60"
      >
        <RefreshCw
          size={16}
          aria-hidden
          className={q.isFetching ? "animate-spin" : ""}
        />
        {q.isFetching ? "Verificando…" : "Verificar agora"}
      </button>
    </Card>
  );
}

function BaseDeDados() {
  const q = useQuery({
    queryKey: ["admin", "base"],
    queryFn: () => getDataBaseSummary(),
    staleTime: 600_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const now = new Date().getFullYear();
  const anos = q.data?.anos ?? [];
  const periodo = anos.length
    ? `${anos[0]}${anos.length > 1 ? ` a ${anos[anos.length - 1]}` : ""}${anos[anos.length - 1] >= now ? ` (${anos[anos.length - 1]} parcial)` : ""}`
    : "—";
  return (
    <Card
      id="t-base"
      title="Base de dados"
      description="O que a API de dados tem hoje"
    >
      {q.isPending ? (
        <div
          role="status"
          aria-label="Carregando"
          className="h-24 animate-pulse rounded-xl bg-surface"
        />
      ) : q.isError ? (
        <p role="alert" className="text-[15px] text-[#9b1c14]">
          Não foi possível consultar a base.{" "}
          <button
            type="button"
            className="inline-flex min-h-11 items-center font-semibold underline"
            onClick={() => void q.refetch()}
          >
            Tentar novamente
          </button>
        </p>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-[15px]">
          <dt className="text-ink-3">Municípios com dados</dt>
          <dd className="font-bold">
            {q.data.comDados != null
              ? `${int(q.data.comDados)} de ${int(TOTAL_MUNICIPIOS_CE)}`
              : int(TOTAL_MUNICIPIOS_CE)}
          </dd>
          <dt className="text-ink-3">Período</dt>
          <dd className="font-bold">{periodo}</dd>
          <dt className="text-ink-3">Valor sem porte</dt>
          <dd className="font-bold">
            {q.data.semPorte != null && q.data.analisados
              ? `${q.data.semPorte.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% de ${int(q.data.analisados)} pagamentos`
              : "—"}
          </dd>
        </dl>
      )}
    </Card>
  );
}

function Demo() {
  const d = useAdminData();
  const fila = d.fila;
  const maisAntigo = fila.length
    ? Math.max(...fila.map((r) => diasAtras(r.enviado, d.today)))
    : 0;
  const validadas = d.empresas.filter((e) => e.cadastro === "validado");
  const validadasAtivas = validadas.filter(
    (e) => e.assinatura === "ativa",
  ).length;
  const gestoresAtivos = d.usuarios.filter(
    (u) => u.perfil === "gestor" && u.ativo,
  );
  const gestores = gestoresAtivos.length;
  const gestoresPagantes = gestoresAtivos.filter(
    (u) => u.assinatura === "ativa",
  ).length;
  const recusados = d.cobrancas.filter((c) => c.situacao === "recusado").length;
  const pix = d.cobrancas.filter((c) => c.situacao === "pix").length;
  const pendentesAntigas = d.empresas.filter(
    (e) =>
      e.cadastro === "pendencia" &&
      e.pendenteDesde &&
      diasAtras(e.pendenteDesde, d.today) > 7,
  ).length;
  const pagamentos = recusados + pix;

  const kpis = [
    {
      label: "Cadastros em revisão",
      valor: fila.length,
      nota: fila.length
        ? `O mais antigo ${haDias(maisAntigo)}`
        : "Nenhum na fila",
      href: "/admin/revisoes",
      cor: "#0b4fb3",
    },
    {
      label: "Empresas validadas",
      valor: validadas.length,
      nota: `${validadasAtivas} com assinatura ativa`,
      href: "/admin/empresas",
      cor: "#001e2d",
    },
    {
      label: "Gestores ativos",
      valor: gestores,
      nota: `${gestoresPagantes} com assinatura ativa`,
      href: "/admin/usuarios",
      cor: "#001e2d",
    },
    {
      label: "Assinaturas ativas",
      valor: d.ativas.length,
      nota: `${brl(d.receita)} por mês`,
      href: "/admin/assinaturas",
      cor: "#17603f",
    },
  ];
  const pend = [
    {
      n: fila.length,
      titulo: "Documentos ilegíveis para revisar",
      nota: "A leitura automática não conseguiu ler o documento",
      acao: "Revisar",
      href: "/admin/revisoes",
      bg: "#e8f0fb",
      fg: "#0b4fb3",
    },
    {
      n: recusados,
      titulo: "Cobranças de cartão recusadas",
      nota: "A assinatura fica suspensa até o pagamento",
      acao: "Ver",
      href: "/admin/assinaturas?situacao=recusado",
      bg: "#fde8e7",
      fg: "#9b1c14",
    },
    {
      n: pix,
      titulo: "Pix gerados e ainda não pagos",
      nota: "O acesso só é liberado depois da confirmação",
      acao: "Ver",
      href: "/admin/assinaturas?situacao=pix",
      bg: "#fef3c7",
      fg: "#6b4e00",
    },
    {
      n: pendentesAntigas,
      titulo: "Empresas com pendência há mais de 7 dias",
      nota: "Pediram correção e ainda não reenviaram o documento",
      acao: "Ver",
      href: "/admin/empresas?cadastro=pendencia",
      bg: "#fef3c7",
      fg: "#6b4e00",
    },
  ].filter((p) => p.n > 0);

  type Linha = {
    id: string;
    nome: string;
    perfil: string;
    local: string;
    data: Date;
    s: Cadastro | "ativo" | "inativo";
  };
  const ultimos: Linha[] = [
    ...d.empresas.map((e) => ({
      id: e.id,
      nome: e.nome,
      perfil: PERFIL.empresa,
      local: e.local,
      data: e.desde,
      s: e.cadastro,
    })),
    ...d.usuarios
      .filter((u) => u.perfil === "gestor")
      .map((u) => ({
        id: u.id,
        nome: `${u.nome} · ${u.org}`,
        perfil: PERFIL.gestor,
        local: u.local ?? "—",
        data: u.desde,
        s: (u.ativo ? "ativo" : "inativo") as Linha["s"],
      })),
  ]
    .sort((a, b) => b.data.getTime() - a.data.getTime())
    .slice(0, 5);

  return (
    <div className={wrap}>
      <AdminHeader title="Visão geral">
        {fila.length ? (
          <>
            <strong>
              {plural(fila.length, "cadastro espera", "cadastros esperam")}
            </strong>{" "}
            sua revisão; o mais antigo chegou {haDias(maisAntigo)}.
          </>
        ) : (
          "Nenhum cadastro espera revisão."
        )}{" "}
        {pagamentos
          ? `Há também ${plural(pagamentos, "pagamento que precisa", "pagamentos que precisam")} de atenção.`
          : "Nenhum pagamento precisa de atenção."}
      </AdminHeader>

      <section
        aria-label="Números da plataforma"
        className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4"
      >
        {kpis.map((k) => (
          <Link
            key={k.label}
            href={k.href}
            className="flex flex-col gap-1 rounded-xl border border-t-[6px] border-line bg-white px-4 py-4 text-ink hover:border-line-mid md:px-5 md:py-5"
            style={{ borderTopColor: k.cor }}
          >
            <span className="text-[15px] font-semibold text-ink-3">
              {k.label}
            </span>
            <span className="text-[30px] leading-tight font-extrabold tabular-nums">
              {int(k.valor)}
            </span>
            <span className="text-sm text-ink-3">{k.nota}</span>
          </Link>
        ))}
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card
          id="t-pend"
          title="O que precisa de atenção"
          description="Do mais urgente para o menos urgente"
        >
          {pend.length ? (
            <ul className="flex flex-col">
              {pend.map((p) => (
                <li
                  key={p.titulo}
                  className="flex items-center gap-3.5 border-b border-line-soft py-3.5 last:border-b-0"
                >
                  <span
                    aria-hidden
                    className="inline-flex size-10 flex-none items-center justify-center rounded-lg text-[17px] font-extrabold"
                    style={{ background: p.bg, color: p.fg }}
                  >
                    {p.n}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">
                      <span className="sr-only">{p.n} · </span>
                      {p.titulo}
                    </p>
                    <p className="text-[15px] text-ink-3">{p.nota}</p>
                  </div>
                  <Link
                    href={p.href}
                    className="inline-flex min-h-11 flex-none items-center gap-1 text-[15px] font-bold hover:text-info"
                  >
                    {p.acao}
                    <span className="sr-only">: {p.titulo}</span>
                    <ArrowRight size={16} aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p
              role="status"
              className="rounded-xl bg-success-tint px-4 py-3.5 font-bold text-success"
            >
              Tudo em dia. Nada precisa de atenção agora.
            </p>
          )}
        </Card>
        <div className="flex flex-col gap-6">
          <Servicos />
          <BaseDeDados />
        </div>
      </div>

      <Card
        id="t-ult"
        title="Últimos cadastros"
        description="Empresas e gestores, do mais recente para o mais antigo"
        action={
          <Link
            href="/admin/usuarios"
            className="inline-flex min-h-11 items-center gap-1 text-[15px] font-bold hover:text-info"
          >
            Ver todos os usuários <ArrowRight size={16} aria-hidden />
          </Link>
        }
      >
        <table className="hidden w-full border-collapse text-[15px] md:table">
          <thead>
            <tr>
              {["Nome", "Perfil", "Município", "Data", "Situação"].map((h) => (
                <th key={h} scope="col" className={th}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ultimos.map((u) => (
              <tr key={u.id}>
                <th scope="row" className={`${td} text-left font-bold`}>
                  {u.nome}
                </th>
                <td className={td}>{u.perfil}</td>
                <td className={td}>{u.local}</td>
                <td className={`${td} tabular-nums`}>{dataBR(u.data)}</td>
                <td className={td}>
                  <Pill s={u.s} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="flex flex-col md:hidden">
          {ultimos.map((u) => (
            <li
              key={u.id}
              className="flex flex-col gap-1 border-b border-line-soft py-3 last:border-b-0"
            >
              <p className="font-bold">{u.nome}</p>
              <p className="text-[15px] text-ink-3">
                {u.perfil} · {u.local} · {dataBR(u.data)}
              </p>
              <div>
                <Pill s={u.s} />
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

export function AdminOverview() {
  if (env.USE_MOCK_AUTH) return <Demo />;
  return (
    <div className={wrap}>
      <AdminHeader title="Visão geral">
        Contas e cadastros do Atlas, a situação dos serviços e da base de
        dados. Assinaturas ainda não têm rota no backend.
      </AdminHeader>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Contas />
        <Servicos />
        <BaseDeDados />
      </div>
    </div>
  );
}
