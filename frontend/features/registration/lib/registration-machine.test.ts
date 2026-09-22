import { describe, expect, it } from "vitest";

import {
  REGISTRATION_STEP_DETAILS,
  getRegistrationProgress,
  getRegistrationStepIndex,
  getRegistrationStepState,
} from "@/features/registration/lib/registration-machine";

const progressCases = [
  ["INFORMAR_CNPJ", 0, 14],
  ["INFORMAR_RESPONSAVEL", 1, 29],
  ["CONFIRMAR_DADOS", 2, 43],
  ["DEFINIR_CNAES", 3, 57],
  ["DEFINIR_MUNICIPIOS", 4, 71],
  ["DEFINIR_PREFERENCIAS", 5, 86],
  ["ACOMPANHAR_STATUS", 6, 100],
] as const;

describe("registration-machine", () => {
  it("mantém as sete etapas na ordem correta", () => {
    expect(REGISTRATION_STEP_DETAILS.map((step) => step.id)).toEqual([
      "INFORMAR_CNPJ",
      "INFORMAR_RESPONSAVEL",
      "CONFIRMAR_DADOS",
      "DEFINIR_CNAES",
      "DEFINIR_MUNICIPIOS",
      "DEFINIR_PREFERENCIAS",
      "ACOMPANHAR_STATUS",
    ]);
  });

  it.each(progressCases)(
    "calcula a posição e o progresso de %s",
    (step, expectedIndex, expectedProgress) => {
      expect(getRegistrationStepIndex(step)).toBe(expectedIndex);
      expect(getRegistrationProgress(step)).toBe(expectedProgress);
    },
  );

  it("marca etapas anteriores como concluídas", () => {
    expect(getRegistrationStepState("INFORMAR_CNPJ", "CONFIRMAR_DADOS")).toBe(
      "completed",
    );
  });

  it("marca a etapa recebida pelo backend como atual", () => {
    expect(getRegistrationStepState("CONFIRMAR_DADOS", "CONFIRMAR_DADOS")).toBe(
      "current",
    );
  });

  it("marca etapas posteriores como pendentes", () => {
    expect(
      getRegistrationStepState("DEFINIR_PREFERENCIAS", "CONFIRMAR_DADOS"),
    ).toBe("pending");
  });
});
