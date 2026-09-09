import Link from "next/link";

import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  FileClock,
  LockKeyhole,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

import type {
  RegistrationSnapshot,
  RegistrationStatus,
} from "@/features/registration/types/registration";

import { cn } from "@/lib/utils";

type StatusStepProps = {
  snapshot: RegistrationSnapshot;
};

type StatusContent = {
  label: string;
  description: string;
  className: string;
};

const STATUS_CONTENT: Record<RegistrationStatus, StatusContent> = {
  RASCUNHO: {
    label: "Rascunho",
    description: "Seu cadastro ainda possui etapas pendentes.",
    className:
      "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300",
  },
  DOCUMENTOS_PENDENTES: {
    label: "Documentos pendentes",
    description: "Ainda existem documentos obrigatórios aguardando envio.",
    className:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  PROCESSANDO: {
    label: "Processando",
    description: "Os documentos estão passando pelas verificações automáticas.",
    className:
      "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300",
  },
  EM_ANALISE: {
    label: "Em análise",
    description:
      "Seu cadastro foi recebido e aguarda a análise da equipe responsável.",
    className:
      "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300",
  },
  CORRECAO_NECESSARIA: {
    label: "Correção necessária",
    description:
      "Algumas informações precisam ser corrigidas antes de uma nova análise.",
    className:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  APROVADO: {
    label: "Aprovado",
    description: "O cadastro foi aprovado. A empresa já pode acessar o Atlas.",
    className:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  REJEITADO: {
    label: "Rejeitado",
    description:
      "O cadastro não foi aprovado. Consulte as orientações recebidas.",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  BLOQUEADO: {
    label: "Bloqueado",
    description: "O cadastro está bloqueado. Entre em contato com o suporte.",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
  },
};

function StatusIcon({ status }: { status: RegistrationStatus }) {
  if (status === "APROVADO") {
    return <CheckCircle2 className="size-7" />;
  }

  if (status === "REJEITADO") {
    return <XCircle className="size-7" />;
  }

  if (status === "BLOQUEADO") {
    return <LockKeyhole className="size-7" />;
  }

  if (status === "CORRECAO_NECESSARIA") {
    return <AlertTriangle className="size-7" />;
  }

  if (status === "PROCESSANDO") {
    return <FileClock className="size-7" />;
  }

  return <Clock3 className="size-7" />;
}

export function StatusStep({ snapshot }: StatusStepProps) {
  const content = STATUS_CONTENT[snapshot.statusCadastro];

  return (
    <section aria-labelledby="status-step-title" className="space-y-6">
      <div className="space-y-2">
        <h2 id="status-step-title" className="text-xl font-semibold">
          Acompanhe seu cadastro
        </h2>

        <p className="text-sm leading-6 text-muted-foreground">
          O status abaixo é fornecido pelo servidor e será atualizado conforme o
          andamento da análise.
        </p>
      </div>

      <div className={cn("space-y-4 rounded-xl border p-5", content.className)}>
        <div className="flex items-center gap-3">
          <StatusIcon status={snapshot.statusCadastro} />

          <div className="space-y-1">
            <Badge variant="outline" className={content.className}>
              {content.label}
            </Badge>

            <p className="text-sm font-medium">
              {snapshot.dados.nomeFantasia ??
                snapshot.dados.razaoSocial ??
                "Empresa cadastrada"}
            </p>
          </div>
        </div>

        <p className="text-sm leading-6">{content.description}</p>
      </div>

      <div className="rounded-xl border bg-muted/20 p-4">
        <p className="text-sm font-medium">O que acontece agora?</p>

        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Você poderá retornar a esta página para acompanhar alterações no
          status sem repetir o cadastro.
        </p>
      </div>

      <Link
        href="/login"
        className={buttonVariants({
          variant: "outline",
        })}
      >
        Ir para o login
      </Link>
    </section>
  );
}
