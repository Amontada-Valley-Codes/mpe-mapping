"use client";

import { useMemo, useState } from "react";

import { EmpresaDetails } from "@/features/companies/components/empresa-details";
import { EmpresasFilters } from "@/features/companies/components/empresas-filters";
import { EmpresasTable } from "@/features/companies/components/empresas-table";

import { Button } from "@/components/ui/button";

import { empresasMock } from "@/features/companies/mocks/empresas.mock";

import type { Empresa } from "@/features/companies/types/empresa";

const ITENS_POR_PAGINA = 10;

type OrdenacaoCampo = "nome" | "municipio" | "valor";
type OrdenacaoDirecao = "asc" | "desc";

export function EmpresasContent() {
  const [busca, setBusca] = useState("");
  const [municipio, setMunicipio] = useState("todos");
  const [setor, setSetor] = useState("todos");
  const [porte, setPorte] = useState("todos");
  const [natureza, setNatureza] = useState("todas");

  const [paginaAtual, setPaginaAtual] = useState(1);

  const [ordenacaoCampo, setOrdenacaoCampo] = useState<OrdenacaoCampo>("nome");

  const [ordenacaoDirecao, setOrdenacaoDirecao] =
    useState<OrdenacaoDirecao>("asc");

  const [empresaSelecionada, setEmpresaSelecionada] = useState<Empresa | null>(
    null,
  );

  const empresasFiltradas = useMemo(() => {
    return empresasMock.filter((empresa) => {
      const termo = busca.trim().toLowerCase();

      const correspondeBusca =
        termo === "" ||
        empresa.razaoSocial.toLowerCase().includes(termo) ||
        empresa.nomeFantasia.toLowerCase().includes(termo) ||
        empresa.cnpj.toLowerCase().includes(termo);

      const correspondeMunicipio =
        municipio === "todos" || empresa.municipio === municipio;

      const correspondeSetor = setor === "todos" || empresa.setor === setor;

      const correspondePorte = porte === "todos" || empresa.porte === porte;

      const correspondeNatureza =
        natureza === "todas" || empresa.naturezaDespesa === natureza;

      return (
        correspondeBusca &&
        correspondeMunicipio &&
        correspondeSetor &&
        correspondePorte &&
        correspondeNatureza
      );
    });
  }, [busca, municipio, setor, porte, natureza]);

  const empresasOrdenadas = useMemo(() => {
    return [...empresasFiltradas].sort((a, b) => {
      let comparacao = 0;

      if (ordenacaoCampo === "nome") {
        comparacao = a.nomeFantasia.localeCompare(b.nomeFantasia, "pt-BR");
      }

      if (ordenacaoCampo === "municipio") {
        comparacao = a.municipio.localeCompare(b.municipio, "pt-BR");
      }

      if (ordenacaoCampo === "valor") {
        comparacao = a.valorRelacionado - b.valorRelacionado;
      }

      return ordenacaoDirecao === "asc" ? comparacao : -comparacao;
    });
  }, [empresasFiltradas, ordenacaoCampo, ordenacaoDirecao]);

  const totalPaginas = Math.max(
    1,
    Math.ceil(empresasOrdenadas.length / ITENS_POR_PAGINA),
  );

  const empresasPaginadas = useMemo(() => {
    const inicio = (paginaAtual - 1) * ITENS_POR_PAGINA;

    const fim = inicio + ITENS_POR_PAGINA;

    return empresasOrdenadas.slice(inicio, fim);
  }, [empresasOrdenadas, paginaAtual]);

  function limparFiltros() {
    setBusca("");
    setMunicipio("todos");
    setSetor("todos");
    setPorte("todos");
    setNatureza("todas");
    setPaginaAtual(1);
  }

  function verDetalhes(empresa: Empresa) {
    setEmpresaSelecionada(empresa);
  }

  function irParaPagina(pagina: number) {
    if (pagina < 1 || pagina > totalPaginas) {
      return;
    }

    setPaginaAtual(pagina);
  }

  function atualizarBusca(value: string) {
    setBusca(value);
    setPaginaAtual(1);
  }

  function atualizarMunicipio(value: string) {
    setMunicipio(value);
    setPaginaAtual(1);
  }

  function atualizarSetor(value: string) {
    setSetor(value);
    setPaginaAtual(1);
  }

  function atualizarPorte(value: string) {
    setPorte(value);
    setPaginaAtual(1);
  }

  function atualizarNatureza(value: string) {
    setNatureza(value);
    setPaginaAtual(1);
  }

  function alterarOrdenacao(campo: OrdenacaoCampo) {
    if (ordenacaoCampo === campo) {
      setOrdenacaoDirecao((anterior) => (anterior === "asc" ? "desc" : "asc"));

      return;
    }

    setOrdenacaoCampo(campo);
    setOrdenacaoDirecao("asc");
    setPaginaAtual(1);
  }

  return (
    <div className="flex flex-col gap-6">
      <EmpresasFilters
        busca={busca}
        municipio={municipio}
        setor={setor}
        porte={porte}
        natureza={natureza}
        onBuscaChange={atualizarBusca}
        onMunicipioChange={atualizarMunicipio}
        onSetorChange={atualizarSetor}
        onPorteChange={atualizarPorte}
        onNaturezaChange={atualizarNatureza}
        onLimpar={limparFiltros}
      />

      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">
            {empresasFiltradas.length}
          </span>{" "}
          {empresasFiltradas.length === 1
            ? "empresa encontrada"
            : "empresas encontradas"}
        </p>

        <p className="text-sm text-muted-foreground">
          Página{" "}
          <span className="font-medium text-foreground">{paginaAtual}</span> de{" "}
          <span className="font-medium text-foreground">{totalPaginas}</span>
        </p>
      </div>

      <EmpresasTable
        empresas={empresasPaginadas}
        onVerDetalhes={verDetalhes}
        ordenacaoCampo={ordenacaoCampo}
        ordenacaoDirecao={ordenacaoDirecao}
        onOrdenar={alterarOrdenacao}
      />

      {empresasFiltradas.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={paginaAtual === 1}
            onClick={() => irParaPagina(paginaAtual - 1)}
          >
            Anterior
          </Button>

          {Array.from({ length: totalPaginas }, (_, index) => index + 1).map(
            (pagina) => (
              <Button
                key={pagina}
                variant={pagina === paginaAtual ? "default" : "outline"}
                size="sm"
                onClick={() => irParaPagina(pagina)}
              >
                {pagina}
              </Button>
            ),
          )}

          <Button
            variant="outline"
            size="sm"
            disabled={paginaAtual === totalPaginas}
            onClick={() => irParaPagina(paginaAtual + 1)}
          >
            Próxima
          </Button>
        </div>
      )}

      <EmpresaDetails
        empresa={empresaSelecionada}
        open={empresaSelecionada !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEmpresaSelecionada(null);
          }
        }}
      />
    </div>
  );
}
