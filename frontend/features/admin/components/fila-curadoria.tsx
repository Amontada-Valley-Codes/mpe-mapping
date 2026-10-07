"use client";

import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Loader2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Tags,
} from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

import { useAuth } from "@/features/auth/context/auth-context";
import {
  liberarEmpresa,
  listarEmpresasCadastro,
  suspenderEmpresa,
} from "@/features/admin/services/empresas-admin.service";
import type { EmpresaCadastro } from "@/features/admin/types/empresa-cadastro";

const ROTULO_STATUS: Record<EmpresaCadastro["status"], string> = {
  PENDENTE: "Pendente",
  LIBERADO: "Liberado",
  SUSPENSO: "Suspenso",
};

function VarianteStatus({ status }: { status: EmpresaCadastro["status"] }) {
  const variante =
    status === "LIBERADO" ? "default" : status === "SUSPENSO" ? "destructive" : "secondary";

  return <Badge variant={variante}>{ROTULO_STATUS[status]}</Badge>;
}

type AcaoPendente = {
  empresa: EmpresaCadastro;
  tipo: "LIBERAR" | "SUSPENDER";
};

export function FilaCuradoria() {
  const { user } = useAuth();
  const [empresas, setEmpresas] = useState<EmpresaCadastro[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [acaoPendente, setAcaoPendente] = useState<AcaoPendente | null>(null);
  const [justificativa, setJustificativa] = useState("");
  const [processando, setProcessando] = useState(false);
  const [erroAcao, setErroAcao] = useState<string | null>(null);

  async function carregar() {
    setCarregando(true);
    setErro(null);

    try {
      const resultado = await listarEmpresasCadastro();
      setEmpresas(resultado);
    } catch (error) {
      console.error("Erro ao carregar fila de curadoria:", error);
      setErro("Não foi possível carregar a fila de curadoria agora.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    let ativo = true;

    listarEmpresasCadastro()
      .then((resultado) => {
        if (ativo) setEmpresas(resultado);
      })
      .catch((error: unknown) => {
        if (!ativo) return;
        console.error("Erro ao carregar fila de curadoria:", error);
        setErro("Não foi possível carregar a fila de curadoria agora.");
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, []);

  function abrirConfirmacao(empresa: EmpresaCadastro, tipo: "LIBERAR" | "SUSPENDER") {
    setAcaoPendente({ empresa, tipo });
    setJustificativa("");
    setErroAcao(null);
  }

  async function confirmarAcao() {
    if (!acaoPendente) return;

    setProcessando(true);
    setErroAcao(null);

    const usuarioAdmin = user?.email ?? "admin@atlas.exemplo";

    try {
      if (acaoPendente.tipo === "LIBERAR") {
        await liberarEmpresa(acaoPendente.empresa.id, usuarioAdmin);
      } else {
        await suspenderEmpresa(acaoPendente.empresa.id, usuarioAdmin, justificativa);
      }

      setAcaoPendente(null);
      await carregar();
    } catch (error) {
      setErroAcao(
        error instanceof Error ? error.message : "Não foi possível concluir a decisão.",
      );
    } finally {
      setProcessando(false);
    }
  }

  if (carregando) {
    return (
      <div className="flex flex-col gap-3">
        {Array.from({ length: 3 }).map((_, indice) => (
          <Skeleton key={indice} className="h-32 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (erro) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between gap-4 rounded-lg border border-destructive/30 bg-destructive/10 p-4"
      >
        <span className="flex items-center gap-2 text-sm text-destructive">
          <AlertTriangle className="size-4 shrink-0" />
          {erro}
        </span>

        <Button size="sm" variant="outline" onClick={() => void carregar()}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  if (empresas.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-12 text-center">
        <Building2 className="size-6 text-muted-foreground" />
        <p className="font-medium">Nenhuma empresa cadastrada até o momento.</p>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-4">
        {empresas.map((empresa) => (
          <Card key={empresa.id}>
            <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-base">{empresa.razaoSocial}</CardTitle>
                <CardDescription>
                  {empresa.cnpj} · responsável: {empresa.responsavelNome}
                </CardDescription>
              </div>

              <VarianteStatus status={empresa.status} />
            </CardHeader>

            <CardContent className="flex flex-col gap-4">
              <div className="grid gap-3 text-sm text-muted-foreground sm:grid-cols-2">
                <p className="flex items-center gap-1.5">
                  <Tags className="size-3.5 shrink-0" />
                  CNAEs: {empresa.cnaes.join(", ")}
                </p>

                <p className="flex items-center gap-1.5">
                  <MapPin className="size-3.5 shrink-0" />
                  Municípios de interesse: {empresa.municipiosInteresse.join(", ")}
                </p>
              </div>

              {empresa.historico.length > 0 ? (
                <ul className="flex flex-col gap-1 border-t pt-3 text-xs text-muted-foreground">
                  {empresa.historico.map((decisao, indice) => (
                    <li key={indice}>
                      {new Date(decisao.data).toLocaleString("pt-BR")} —{" "}
                      {decisao.decisao === "LIBERAR" ? "liberado" : "suspenso"} por{" "}
                      {decisao.usuarioAdmin}
                      {decisao.justificativa ? `: ${decisao.justificativa}` : ""}
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="flex flex-wrap gap-2 border-t pt-3">
                {empresa.status !== "LIBERADO" ? (
                  <Button
                    size="sm"
                    className="gap-2"
                    onClick={() => abrirConfirmacao(empresa, "LIBERAR")}
                  >
                    <ShieldCheck className="size-4" />
                    Liberar acesso
                  </Button>
                ) : null}

                {empresa.status === "LIBERADO" ? (
                  <Button
                    size="sm"
                    variant="destructive"
                    className="gap-2"
                    onClick={() => abrirConfirmacao(empresa, "SUSPENDER")}
                  >
                    <ShieldAlert className="size-4" />
                    Suspender acesso
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog
        open={acaoPendente !== null}
        onOpenChange={(aberto) => {
          if (!aberto) setAcaoPendente(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {acaoPendente?.tipo === "LIBERAR" ? "Liberar acesso" : "Suspender acesso"}
            </DialogTitle>

            <DialogDescription>
              {acaoPendente?.tipo === "LIBERAR"
                ? `Confirmar a liberação de acesso para ${acaoPendente?.empresa.razaoSocial}? Esta decisão é administrativa e será registrada com seu usuário.`
                : `Confirmar a suspensão de acesso para ${acaoPendente?.empresa.razaoSocial}? Informe uma justificativa — ela ficará registrada no histórico da empresa.`}
            </DialogDescription>
          </DialogHeader>

          {acaoPendente?.tipo === "SUSPENDER" ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="justificativa-suspensao">Justificativa</Label>
              <Textarea
                id="justificativa-suspensao"
                value={justificativa}
                onChange={(evento) => setJustificativa(evento.target.value)}
                placeholder="Descreva o motivo da suspensão..."
                rows={3}
              />
            </div>
          ) : null}

          {erroAcao ? <p className="text-sm text-destructive">{erroAcao}</p> : null}

          <DialogFooter>
            <Button variant="outline" onClick={() => setAcaoPendente(null)} disabled={processando}>
              Cancelar
            </Button>

            <Button
              variant={acaoPendente?.tipo === "SUSPENDER" ? "destructive" : "default"}
              onClick={() => void confirmarAcao()}
              disabled={
                processando ||
                (acaoPendente?.tipo === "SUSPENDER" && !justificativa.trim())
              }
              className="gap-2"
            >
              {processando ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <CheckCircle2 className="size-4" />
              )}
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
