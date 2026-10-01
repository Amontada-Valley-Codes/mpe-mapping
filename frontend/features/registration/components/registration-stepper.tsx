import { Check } from "lucide-react";

import {
  REGISTRATION_STEP_DETAILS,
  getRegistrationProgress,
  getRegistrationStepState,
} from "@/features/registration/lib/registration-machine";

import type { RegistrationStep } from "@/features/registration/types/registration";

import { cn } from "@/lib/utils";

type RegistrationStepperProps = {
  currentStep: RegistrationStep;
};

export function RegistrationStepper({ currentStep }: RegistrationStepperProps) {
  const progress = getRegistrationProgress(currentStep);

  return (
    <nav aria-label="Progresso do cadastro" className="space-y-5">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-4 text-sm">
          <span className="font-medium">Progresso do cadastro</span>

          <span className="text-muted-foreground">{progress}%</span>
        </div>

        <div
          role="progressbar"
          aria-label="Progresso do cadastro"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {REGISTRATION_STEP_DETAILS.map((stepDetails, index) => {
          const state = getRegistrationStepState(stepDetails.id, currentStep);

          return (
            <li
              key={stepDetails.id}
              aria-current={state === "current" ? "step" : undefined}
              data-state={state}
              className="min-w-0"
            >
              <div className="flex items-start gap-2 md:flex-col">
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors",
                    state === "completed" &&
                      "border-primary bg-primary text-primary-foreground",
                    state === "current" &&
                      "border-primary bg-primary/10 text-primary",
                    state === "pending" &&
                      "border-border bg-background text-muted-foreground",
                  )}
                >
                  {state === "completed" ? (
                    <Check className="size-4" />
                  ) : (
                    index + 1
                  )}
                </span>

                <span className="min-w-0">
                  <span
                    className={cn(
                      "block truncate text-sm font-medium",
                      state === "pending" && "text-muted-foreground",
                    )}
                  >
                    {stepDetails.title}
                  </span>

                  <span className="hidden text-xs text-muted-foreground lg:block">
                    {stepDetails.description}
                  </span>
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
