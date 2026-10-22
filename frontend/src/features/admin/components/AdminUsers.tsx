"use client";
import { useState } from "react";
import { toast } from "sonner";
import { PERFIL, quando, type Perfil } from "../demo";
import { useAdminData, useAdminStore } from "../store";
import { AdminHeader, DemoOnly, FilterTabs, Pill, td, th, wrap } from "./ui";

type Aba = "todos" | Perfil;

function Users({ me }: { me: { nome: string; email: string } }) {
  const d = useAdminData();
  const alternar = useAdminStore((s) => s.alternarUsuario);
  const [aba, setAba] = useState<Aba>("todos");

  // O administrador logado entra na lista e não pode se desativar.
  const todos = [
    ...d.usuarios.map((u) => ({ ...u, eu: false })),
    {
      id: "me",
      nome: me.nome,
      email: me.email,
      perfil: "admin" as const,
      org: "Equipe Atlas",
      ultimoAcesso: d.today,
      ativo: true,
      eu: true,
    },
  ].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const linhas = todos.filter((u) => aba === "todos" || u.perfil === aba);
  const count = (p: Aba) =>
    p === "todos" ? todos.length : todos.filter((u) => u.perfil === p).length;

  const toggle = (u: (typeof todos)[number]) => {
    alternar(u.id);
    toast.success(
      u.ativo ? `${u.nome} foi desativado(a).` : `${u.nome} foi reativado(a).`,
    );
  };
  const acao = (u: (typeof todos)[number]) =>
    u.eu ? (
      <span className="text-[15px] text-[#3d5466]">Você</span>
    ) : (
      <button
        type="button"
        onClick={() => toggle(u)}
        aria-label={`${u.ativo ? "Desativar" : "Reativar"} ${u.nome}`}
        className={`inline-flex min-h-11 items-center rounded-[10px] border-[1.5px] px-4 text-[15px] font-bold ${u.ativo ? "border-[#e4b4b0] text-[#9b1c14] hover:bg-[#fdf3f2]" : "border-[#9fd3b8] text-[#17603f] hover:bg-[#e7f5ee]"}`}
      >
        {u.ativo ? "Desativar" : "Reativar"}
      </button>
    );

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
        <FilterTabs<Aba>
          label="Filtrar por perfil"
          value={aba}
          onChange={setAba}
          tabs={[
            { key: "todos", label: "Todos", count: count("todos") },
            { key: "empresa", label: "Empresas", count: count("empresa") },
            { key: "gestor", label: "Gestores", count: count("gestor") },
            { key: "admin", label: "Administradores", count: count("admin") },
          ]}
        />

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
            {linhas.map((u) => (
              <tr key={u.id}>
                <th scope="row" className={`${td} text-left`}>
                  <span className="block font-bold">{u.nome}</span>
                  <span className="block text-sm font-normal break-all text-[#3d5466]">
                    {u.email}
                  </span>
                </th>
                <td className={td}>{PERFIL[u.perfil]}</td>
                <td className={td}>{u.org}</td>
                <td className={td}>
                  {u.eu
                    ? "agora"
                    : u.ativo
                      ? quando(u.ultimoAcesso, d.today)
                      : "—"}
                </td>
                <td className={td}>
                  <Pill s={u.ativo ? "ativo" : "inativo"} />
                </td>
                <td className={`${td} text-right`}>{acao(u)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="flex flex-col lg:hidden">
          {linhas.map((u) => (
            <li
              key={u.id}
              className="flex flex-col gap-1.5 border-b border-[#eef2f6] py-3.5 last:border-b-0"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold">{u.nome}</p>
                  <p className="text-sm break-all text-[#3d5466]">{u.email}</p>
                </div>
                <Pill s={u.ativo ? "ativo" : "inativo"} />
              </div>
              <p className="text-[15px] text-[#3d5466]">
                {PERFIL[u.perfil]} · {u.org} · último acesso{" "}
                {u.eu
                  ? "agora"
                  : u.ativo
                    ? quando(u.ultimoAcesso, d.today)
                    : "—"}
              </p>
              <div>{acao(u)}</div>
            </li>
          ))}
        </ul>
        <p className="text-sm text-[#3d5466]">
          Um usuário inativo não consegue entrar. Os dados dele continuam
          guardados e ele pode ser reativado.
        </p>
      </section>
    </div>
  );
}

export function AdminUsers({ me }: { me: { nome: string; email: string } }) {
  return (
    <DemoOnly title="Usuários">
      <Users me={me} />
    </DemoOnly>
  );
}
