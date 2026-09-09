import {
  REGISTRATION_STEPS,
  type RegistrationStep,
} from "@/features/registration/types/registration";

export type RegistrationStepState = "completed" | "current" | "pending";

export type RegistrationStepDetails = {
  id: RegistrationStep;
  title: string;
  description: string;
};

export const REGISTRATION_STEP_DETAILS = [
  {
    id: "INFORMAR_CNPJ",
    title: "CNPJ",
    description: "Identificação da empresa",
  },
  {
    id: "INFORMAR_RESPONSAVEL",
    title: "Responsável",
    description: "Dados de acesso",
  },
  {
    id: "CONFIRMAR_DADOS",
    title: "Confirmação",
    description: "Revisão das informações",
  },
  {
    id: "ENVIAR_DOCUMENTOS",
    title: "Documentos",
    description: "Envio dos documentos",
  },
  {
    id: "ACOMPANHAR_STATUS",
    title: "Status",
    description: "Acompanhamento da análise",
  },
] as const satisfies readonly RegistrationStepDetails[];

export function getRegistrationStepIndex(step: RegistrationStep): number {
  return REGISTRATION_STEPS.indexOf(step);
}

export function getRegistrationProgress(step: RegistrationStep): number {
  const currentIndex = getRegistrationStepIndex(step);

  return Math.round(((currentIndex + 1) / REGISTRATION_STEPS.length) * 100);
}

export function getRegistrationStepState(
  step: RegistrationStep,
  currentStep: RegistrationStep,
): RegistrationStepState {
  const stepIndex = getRegistrationStepIndex(step);
  const currentIndex = getRegistrationStepIndex(currentStep);

  if (stepIndex < currentIndex) {
    return "completed";
  }

  if (stepIndex === currentIndex) {
    return "current";
  }

  return "pending";
}
