"use client";

import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

import { RegistrationStepper } from "@/features/registration/components/registration-stepper";
import { CnaeStep } from "@/features/registration/components/steps/cnae-step";
import { CnpjStep } from "@/features/registration/components/steps/cnpj-step";
import { ConfirmationStep } from "@/features/registration/components/steps/confirmation-step";
import { MunicipiosStep } from "@/features/registration/components/steps/municipios-step";
import { PreferenciasStep } from "@/features/registration/components/steps/preferencias-step";
import { ResponsibleStep } from "@/features/registration/components/steps/responsible-step";
import { StatusStep } from "@/features/registration/components/steps/status-step";

import type { CnpjGateway } from "@/features/registration/gateways/cnpj-gateway";

import type { RegistrationGateway } from "@/features/registration/gateways/registration-gateway";

import { useRegistration } from "@/features/registration/hooks/use-registration";

type RegistrationFlowProps = {
  gateway?: RegistrationGateway;
  cnpjQueryGateway?: CnpjGateway;
};

export function RegistrationFlow({
  gateway,
  cnpjQueryGateway,
}: RegistrationFlowProps) {
  const {
    snapshot,
    currentStep,
    loading,
    submitting,
    error,
    submitCnpj,
    submitResponsible,
    confirmData,
    submitCnaes,
    submitMunicipios,
    submitPreferencias,
    goBack,
  } = useRegistration(gateway);

  if (loading) {
    return (
      <Card className="w-full">
        <CardContent className="flex min-h-64 items-center justify-center">
          <div
            role="status"
            className="flex items-center gap-3 text-sm text-muted-foreground"
          >
            <Loader2 className="size-5 animate-spin" />
            Carregando cadastro...
          </div>
        </CardContent>
      </Card>
    );
  }

  let stepContent: ReactNode = null;

  if (currentStep === "INFORMAR_CNPJ") {
    stepContent = (
      <CnpjStep
        submitting={submitting}
        error={error}
        queryGateway={cnpjQueryGateway}
        onContinue={submitCnpj}
      />
    );
  }

  if (currentStep === "INFORMAR_RESPONSAVEL" && snapshot) {
    stepContent = (
      <ResponsibleStep
        defaultName={snapshot.dados.responsavelNome}
        defaultEmail={snapshot.dados.email}
        submitting={submitting}
        error={error}
        onContinue={submitResponsible}
      />
    );
  }

  if (currentStep === "CONFIRMAR_DADOS" && snapshot) {
    stepContent = (
      <ConfirmationStep
        snapshot={snapshot}
        submitting={submitting}
        error={error}
        onBack={goBack}
        onConfirm={confirmData}
      />
    );
  }

  if (currentStep === "DEFINIR_CNAES" && snapshot) {
    stepContent = (
      <CnaeStep
        defaultValue={snapshot.dados.cnaes}
        submitting={submitting}
        error={error}
        onBack={goBack}
        onContinue={submitCnaes}
      />
    );
  }

  if (currentStep === "DEFINIR_MUNICIPIOS" && snapshot) {
    stepContent = (
      <MunicipiosStep
        defaultValue={snapshot.dados.municipiosInteresse}
        submitting={submitting}
        error={error}
        onBack={goBack}
        onContinue={submitMunicipios}
      />
    );
  }

  if (currentStep === "DEFINIR_PREFERENCIAS" && snapshot) {
    stepContent = (
      <PreferenciasStep
        defaultValue={snapshot.dados.limiteDiarioDigest}
        submitting={submitting}
        error={error}
        onBack={goBack}
        onContinue={submitPreferencias}
      />
    );
  }

  if (currentStep === "ACOMPANHAR_STATUS" && snapshot) {
    stepContent = <StatusStep snapshot={snapshot} />;
  }

  return (
    <div className="w-full space-y-6">
      <RegistrationStepper currentStep={currentStep} />

      <Card>
        <CardContent className="p-6 md:p-8">
          {stepContent}
        </CardContent>
      </Card>
    </div>
  );
}
