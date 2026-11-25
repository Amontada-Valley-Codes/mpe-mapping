"use client";
// Ponte entre as telas da admin e os dados: no modo de exemplo, filtra e
// pagina a lista fictícia no navegador; com dados reais, pede à rota só a
// página da tela. O modo é fixo no build, então o hook escolhido nunca muda
// entre renders. Os dois caminhos devolvem o mesmo formato.
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { env } from "@/shared/config/env";
import { combina } from "@/shared/components/ListControls";
import { usePrices } from "@/features/planos/hooks";
import type { Assinatura, Cadastro, Perfil } from "./demo";
import {
  listarAssinaturasAdmin,
  type PaginaAssinaturas,
} from "./api/assinaturas";
import { listarEmpresasAdmin, type EmpresaAdmin } from "./api/empresas";
import {
  alterarSituacaoUsuario,
  listarUsuariosAdmin,
  totaisUsuariosAdmin,
  type TotaisUsuarios,
  type UsuarioAdmin,
} from "./api/usuarios";
import { useAdminData, useAdminStore, type Cobranca } from "./store";

/** Página pedida pela tela. */
export type Pagina = { page: number; size: number };

type Resultado<T> = {
  itens: T[];
  total: number;
  carregando: boolean;
  erro: string | null;
};

const fatia = <T,>(lista: T[], p: Pagina) =>
  lista.slice((p.page - 1) * p.size, p.page * p.size);

const erroDe = (falhou: boolean, oQue: string) =>
  falhou ? `Não foi possível carregar ${oQue}. Tente de novo.` : null;

// ---------- Empresas ----------
export type FiltroEmpresas = {
  busca: string;
  cadastro: Cadastro | "";
  assinatura: Assinatura | "";
};

function useEmpresasDeExemplo(f: FiltroEmpresas, p: Pagina): Resultado<EmpresaAdmin> {
  const digitos = f.busca.replace(/\D/g, "");
  const lista = useAdminData()
    .empresas.filter(
      (e) =>
        (!f.busca.trim() ||
          combina(`${e.nome} ${e.local}`, f.busca) ||
          (digitos.length >= 3 && e.cnpj.replace(/\D/g, "").includes(digitos))) &&
        (!f.cadastro || e.cadastro === f.cadastro) &&
        (!f.assinatura || e.assinatura === f.assinatura),
    )
    .sort((a, b) => b.desde.getTime() - a.desde.getTime());
  return { itens: fatia(lista, p), total: lista.length, carregando: false, erro: null };
}

function useEmpresasDaApi(f: FiltroEmpresas, p: Pagina): Resultado<EmpresaAdmin> {
  const q = useQuery({
    queryKey: ["admin", "empresas", f.busca, f.cadastro, p.page, p.size],
    queryFn: () =>
      listarEmpresasAdmin({ pagina: p.page, limite: p.size, busca: f.busca, cadastro: f.cadastro }),
    // Ao trocar de página, a anterior fica na tela até a nova chegar.
    placeholderData: keepPreviousData,
  });
  return {
    itens: q.data?.itens ?? [],
    total: q.data?.total ?? 0,
    carregando: q.isPending,
    erro: erroDe(q.isError, "as empresas"),
  };
}

export const useEmpresas = env.USE_MOCK_AUTH ? useEmpresasDeExemplo : useEmpresasDaApi;

/** Quantas empresas validadas e em andamento (Visão geral); null enquanto carrega. */
function useContagemDeExemplo() {
  const { empresas } = useAdminData();
  const conta = (c: Cadastro) => empresas.filter((e) => e.cadastro === c).length;
  return { validado: conta("validado"), pendencia: conta("pendencia") };
}

function useContagemDaApi() {
  const conta = (cadastro: Cadastro) => ({
    queryKey: ["admin", "empresas", "total", cadastro],
    queryFn: async () =>
      (await listarEmpresasAdmin({ pagina: 1, limite: 1, cadastro })).total,
  });
  const validado = useQuery(conta("validado"));
  const pendencia = useQuery(conta("pendencia"));
  return validado.isSuccess && pendencia.isSuccess
    ? { validado: validado.data, pendencia: pendencia.data }
    : null;
}

export const useContagemEmpresas: () => {
  validado: number;
  pendencia: number;
} | null = env.USE_MOCK_AUTH ? useContagemDeExemplo : useContagemDaApi;

// ---------- Usuários ----------
export type FiltroUsuarios = { busca: string; perfil: Perfil | "" };
type Eu = { nome: string; email: string };

export type ResultadoUsuarios = Resultado<UsuarioAdmin> & {
  /** Total de cada perfil na base inteira, para as abas; null enquanto carrega. */
  totais: TotaisUsuarios | null;
  /** Desativa quem está ativo e reativa quem está inativo; devolve a mensagem de erro, ou null. */
  alternar: (u: UsuarioAdmin) => Promise<string | null>;
};

function useUsuariosDeExemplo(f: FiltroUsuarios, p: Pagina, eu: Eu): ResultadoUsuarios {
  const d = useAdminData();
  const alternar = useAdminStore((s) => s.alternarUsuario);
  const todos: UsuarioAdmin[] = [
    ...d.usuarios.map((u) => ({
      id: u.id,
      nome: u.nome,
      email: u.email,
      perfil: u.perfil,
      org: u.org,
      ultimoAcesso: u.ultimoAcesso,
      situacao: u.ativo ? ("ativo" as const) : ("inativo" as const),
    })),
    // Os dados de exemplo não têm o administrador logado.
    {
      id: "me",
      nome: eu.nome,
      email: eu.email,
      perfil: "admin",
      org: "Equipe Atlas",
      ultimoAcesso: d.today,
      situacao: "ativo",
    },
  ];
  const conta = (perfil: Perfil) => todos.filter((u) => u.perfil === perfil).length;
  const lista = todos
    .filter(
      (u) =>
        (!f.perfil || u.perfil === f.perfil) &&
        (!f.busca.trim() || combina(`${u.nome} ${u.email} ${u.org}`, f.busca)),
    )
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return {
    itens: fatia(lista, p),
    total: lista.length,
    carregando: false,
    erro: null,
    totais: {
      admin: conta("admin"),
      gestor: conta("gestor"),
      empresa: conta("empresa"),
      gratis: conta("gratis"),
      todos: todos.length,
    },
    alternar: async (u) => {
      alternar(u.id);
      return null;
    },
  };
}

function useUsuariosDaApi(f: FiltroUsuarios, p: Pagina): ResultadoUsuarios {
  const client = useQueryClient();
  const q = useQuery({
    queryKey: ["admin", "usuarios", f.busca, f.perfil, p.page, p.size],
    queryFn: () =>
      listarUsuariosAdmin({ pagina: p.page, limite: p.size, busca: f.busca, perfil: f.perfil }),
    placeholderData: keepPreviousData,
  });
  const mudar = useMutation({
    mutationFn: (u: UsuarioAdmin) =>
      alterarSituacaoUsuario(u.id, u.situacao === "inativo"),
    // Recarrega a lista e os totais da Visão geral.
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin", "usuarios"] }),
  });
  return {
    itens: q.data?.itens ?? [],
    total: q.data?.total ?? 0,
    carregando: q.isPending,
    erro: erroDe(q.isError, "os usuários"),
    totais: q.data?.totais ?? null,
    alternar: async (u) => {
      const r = await mudar.mutateAsync(u);
      return r.ok ? null : r.message;
    },
  };
}

export const useUsuarios: (f: FiltroUsuarios, p: Pagina, eu: Eu) => ResultadoUsuarios =
  env.USE_MOCK_AUTH ? useUsuariosDeExemplo : useUsuariosDaApi;

function useTotaisDeExemplo(): TotaisUsuarios | null {
  const { usuarios } = useAdminData();
  const conta = (p: Perfil) => usuarios.filter((u) => u.perfil === p).length;
  return {
    admin: conta("admin") + 1, // + o administrador logado
    gestor: conta("gestor"),
    empresa: conta("empresa"),
    gratis: conta("gratis"),
    todos: usuarios.length + 1,
  };
}

function useTotaisDaApi(): TotaisUsuarios | null {
  const q = useQuery({
    queryKey: ["admin", "usuarios", "totais"],
    queryFn: () => totaisUsuariosAdmin(),
  });
  return q.data ?? null;
}

/** Totais de usuários por perfil; null enquanto carrega ou se falhar. */
export const useTotaisUsuarios = env.USE_MOCK_AUTH ? useTotaisDeExemplo : useTotaisDaApi;

// ---------- Assinaturas ----------
export type FiltroAssinaturas = { busca: string; situacao: Cobranca["situacao"] | "" };

export type ResultadoAssinaturas = Resultado<Cobranca> &
  Omit<PaginaAssinaturas, "itens" | "total"> & {
    precos: { empresa: number; gestor: number };
    /** Só nos dados de exemplo: avisa que os pagamentos são fictícios. */
    ficticio: boolean;
  };

function useAssinaturasDeExemplo(f: FiltroAssinaturas, p: Pagina): ResultadoAssinaturas {
  const d = useAdminData();
  const porSituacao: ResultadoAssinaturas["porSituacao"] = { todas: d.cobrancas.length };
  for (const c of d.cobrancas) porSituacao[c.situacao] = (porSituacao[c.situacao] ?? 0) + 1;
  const ativas = (plano: Cobranca["plano"]) =>
    d.ativas.filter((c) => c.plano === plano);
  const lista = d.cobrancas.filter(
    (c) =>
      (!f.situacao || c.situacao === f.situacao) &&
      (!f.busca.trim() || combina(c.cliente, f.busca)),
  );
  return {
    itens: fatia(lista, p),
    total: lista.length,
    carregando: false,
    erro: null,
    porSituacao,
    ativasPorPlano: {
      empresa: {
        quantidade: ativas("empresa").length,
        receita: ativas("empresa").reduce((s, c) => s + c.valor, 0),
      },
      gestor: {
        quantidade: ativas("gestor").length,
        receita: ativas("gestor").reduce((s, c) => s + c.valor, 0),
      },
    },
    precos: { empresa: d.precoEmpresa, gestor: d.precoGestor },
    ficticio: true,
  };
}

function useAssinaturasDaApi(f: FiltroAssinaturas, p: Pagina): ResultadoAssinaturas {
  const precos = usePrices();
  const q = useQuery({
    queryKey: ["admin", "assinaturas", f.busca, f.situacao, p.page, p.size],
    queryFn: () =>
      listarAssinaturasAdmin({ pagina: p.page, limite: p.size, busca: f.busca, situacao: f.situacao }),
    placeholderData: keepPreviousData,
  });
  return {
    itens: q.data?.itens ?? [],
    total: q.data?.total ?? 0,
    carregando: q.isPending,
    erro: erroDe(q.isError, "as assinaturas"),
    porSituacao: q.data?.porSituacao ?? { todas: 0 },
    ativasPorPlano: q.data?.ativasPorPlano ?? {
      empresa: { quantidade: 0, receita: 0 },
      gestor: { quantidade: 0, receita: 0 },
    },
    precos,
    ficticio: false,
  };
}

export const useAssinaturas = env.USE_MOCK_AUTH ? useAssinaturasDeExemplo : useAssinaturasDaApi;
