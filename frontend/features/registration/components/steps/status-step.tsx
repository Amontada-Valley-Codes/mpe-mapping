import Link from "next/link";

import { CheckCircle2, Clock3, ShieldAlert } from "lucide-react";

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

const STATUS_CONTENT: Record<Exclude<RegistrationStatus, "RASCUNHO">, StatusContent> = {
  PENDENTE: {
    label: "Pendente",
    description:
      "Seu cadastro foi enviado e aguarda a liberação de um administrador do Atlas. Isso não é um processo automático.",
    className:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  LIBERADO: {
    label: "Liberado",
    description:
      "Seu acesso está liberado. A empresa já pode acompanhar oportunidades compatíveis com os CNAEs e municípios configurados.",
    className:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  SUSPENSO: {
    label: "Suspenso",
    description:
      "O acesso da empresa foi suspenso por decisão administrativa. Entre em contato com o suporte para mais informações.",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
  },
};

function StatusIcon({ status }: { status: keyof typeof STATUS_CONTENT }) {
  if (status === "LIBERADO") {
    return <CheckCircle2 className="size-7" />;
  }

  if (status === "SUSPENSO") {
    return <ShieldAlert className="size-7" />;
  }

  return <Clock3 className="size-7" />;
}

export function StatusStep({ snapshot }: StatusStepProps) {
  const status =
    snapshot.statusCadastro === "RASCUNHO" ? "PENDENTE" : snapshot.statusCadastro;
  const content = STATUS_CONTENT[status];

  return (
    <section aria-labelledby="status-step-title" className="space-y-6">
      <div className="space-y-2">
        <h2 id="status-step-title" className="text-xl font-semibold">
          Acompanhe o acesso da sua empresa
        </h2>

        <p className="text-sm leading-6 text-muted-foreground">
          O status abaixo reflete a decisão administrativa mais recente sobre o acesso da
          sua empresa às oportunidades.
        </p>
      </div>

      <div className={cn("space-y-4 rounded-xl border p-5", content.className)}>
        <div className="flex items-center gap-3">
          <StatusIcon status={status} />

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
          Você poderá retornar a esta página para acompanhar alterações no status sem
          repetir o cadastro. A empresa nunca altera seu próprio status — apenas um
          administrador do Atlas pode liberar ou suspender o acesso.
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
