"use client";
import { useState } from "react";
import { toast } from "sonner";
import {
  Pagination,
  SearchField,
  paginaRemota,
  useAtrasado,
  usePaginaRemota,
} from "@/shared/components/ListControls";
import { PERFIL, quando, type Perfil } from "../demo";
import { useUsuarios } from "../hooks";
import { AdminHeader, FilterTabs, Pill, td, th, wrap } from "./ui";

type Aba = "todos" | Perfil;

/** Usuários: dados reais da API ou de exemplo, conforme o modo (ver hooks.ts). */
export function AdminUsers({ me }: { me: { nome: string; email: string } }) {
  const [aba, setAba] = useState<Aba>("todos");
  const [q, setQ] = useState("");
  const hoje = new Date();
  const busca = useAtrasado(q);
  // Só a página da tela vem do servidor; busca ou aba nova volta para a primeira.
  const pagina = usePaginaRemota(`${aba}|${busca}`);
  const { itens, total, totais, carregando, erro, alternar } = useUsuarios(
    { busca, perfil: aba === "todos" ? "" : aba },
    pagina,
    me,
  );
  // O administrador logado não pode se desativar.
  const linhas = itens.map((u) => ({
    ...u,
    eu: u.email.toLowerCase() === me.email.toLowerCase(),
  }));
  const paged = paginaRemota(pagina, linhas, total);
  // As abas contam a base inteira (não só a página).
  const count = (p: Aba) => totais?.[p] ?? 0;

  const acao = (u: (typeof linhas)[number]) => {
    if (u.eu) return <span className="text-[15px] text-ink-3">Você</span>;
    // Quem ainda não terminou o cadastro não pode ser desativado (regra do backend).
    if (u.situacao === "pendencia") return null;
    const ativo = u.situacao === "ativo";
    return (
      <button
        type="button"
        onClick={async () => {
          const erro = await alternar(u);
          if (erro) toast.error(erro);
          else
            toast.success(
              ativo
                ? `${u.nome} foi desativado(a) e saiu do Atlas.`
                : `${u.nome} foi reativado(a).`,
            );
        }}
        aria-label={`${ativo ? "Desativar" : "Reativar"} ${u.nome}`}
        className={`inline-flex min-h-11 items-center rounded-lg border-[1.5px] px-4 text-[15px] font-bold ${ativo ? "border-[#e4b4b0] text-[#9b1c14] hover:bg-danger-tint" : "border-[#9fd3b8] text-success hover:bg-success-tint"}`}
      >
        {ativo ? "Desativar" : "Reativar"}
      </button>
    );
  };
  const acesso = (u: (typeof linhas)[number]) =>
    u.eu ? "agora" : u.ultimoAcesso ? quando(u.ultimoAcesso, hoje) : "—";

  return (
    <div className={wrap}>
      <AdminHeader title="Usuários">
        Quem acessa o Atlas. O perfil define o que cada um vê: Empresa, Gestor
        Público ou Administrador.
      </AdminHeader>

      <section
        aria-labelledby="t-us"
        className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 md:p-7"
      >
        <h2 id="t-us" className="sr-only">
          Lista de usuários
        </h2>
        <SearchField
          id="busca-usuario"
          value={q}
          onChange={setQ}
          placeholder="Nome, e-mail, empresa ou órgão"
        />
        <FilterTabs<Aba>
          label="Filtrar por perfil"
          value={aba}
          onChange={setAba}
          tabs={[
            { key: "todos", label: "Todos", count: count("todos") },
            { key: "empresa", label: "Empresas", count: count("empresa") },
            { key: "gestor", label: "Gestores", count: count("gestor") },
            { key: "gratis", label: "Contas grátis", count: count("gratis") },
            { key: "admin", label: "Administradores", count: count("admin") },
          ]}
        />
        {erro && (
          <p role="alert" className="py-6 text-center text-base text-danger">
            {erro}
          </p>
        )}
        {carregando && (
          <p role="status" className="py-6 text-center text-base text-ink-3">
            Carregando os usuários…
          </p>
        )}

        <table className="hidden w-full border-collapse text-[15px] lg:table">
          <thead>
            <tr>
              {[
                "Nome",
                "Perfil",
                "Empresa ou órgão",
                "Último acesso",
                "Situação",
              ].map((h) => (
                <th key={h} scope="col" className={th}>
                  {h}
                </th>
              ))}
              <th scope="col" className={th}>
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {paged.items.map((u) => (
              <tr key={u.id}>
                <th scope="row" className={`${td} text-left`}>
                  <span className="block font-bold">{u.nome}</span>
                  <span className="block text-sm font-normal break-all text-ink-3">
                    {u.email}
                  </span>
                </th>
                <td className={td}>{PERFIL[u.perfil]}</td>
                <td className={td}>{u.org}</td>
                <td className={td}>{acesso(u)}</td>
                <td className={td}>
                  <Pill s={u.situacao} />
                </td>
                <td className={`${td} text-right`}>{acao(u)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="flex flex-col lg:hidden">
          {paged.items.map((u) => (
            <li
              key={u.id}
              className="flex flex-col gap-1.5 border-b border-line-soft py-3.5 last:border-b-0"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold">{u.nome}</p>
                  <p className="text-sm break-all text-ink-3">{u.email}</p>
                </div>
                <Pill s={u.situacao} />
              </div>
              <p className="text-[15px] text-ink-3">
                {PERFIL[u.perfil]} · {u.org} · último acesso {acesso(u)}
              </p>
              <div>{acao(u)}</div>
            </li>
          ))}
        </ul>
        {!carregando && !erro && total === 0 && (
          <p className="py-6 text-center text-base text-ink-3">
            Nenhum usuário com essa busca.
          </p>
        )}
        <Pagination paged={paged} label="usuários" />
        <p className="text-sm text-ink-3">
          Um usuário inativo não consegue entrar. Os dados dele continuam
          guardados e ele pode ser reativado.
        </p>
      </section>
    </div>
  );
}
