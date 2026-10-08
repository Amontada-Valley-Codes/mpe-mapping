export type ValidationStatus =
  "enviado" | "em_analise" | "validado" | "pendencia" | "revisao_manual";
export type RegistrationResult = {
  id: string;
  status: ValidationStatus;
  message?: string;
};
export const VALIDATION_LABELS: Record<ValidationStatus, string> = {
  enviado: "Dados recebidos",
  em_analise: "Análise automática em andamento",
  validado: "Validado automaticamente",
  pendencia: "Aguardando correção",
  revisao_manual: "Encaminhado para revisão manual",
};
