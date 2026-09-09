"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";

import {
  AlertCircle,
  ArrowLeft,
  FileCheck2,
  Loader2,
  Upload,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  ACCEPTED_REGISTRATION_FILE_TYPES,
  REGISTRATION_DOCUMENTS,
  formatFileSize,
  validateRegistrationFile,
} from "@/features/registration/lib/registration-documents";

import type {
  RegistrationDocumentType,
  UploadRegistrationDocumentInput,
} from "@/features/registration/types/registration";

type DocumentsStepProps = {
  submitting: boolean;
  error?: string | null;
  onBack: () => Promise<unknown>;
  onContinue: (
    documents: UploadRegistrationDocumentInput[],
  ) => Promise<unknown>;
};

type SelectedFiles = Partial<Record<RegistrationDocumentType, File>>;

type FileErrors = Partial<Record<RegistrationDocumentType, string>>;

export function DocumentsStep({
  submitting,
  error,
  onBack,
  onContinue,
}: DocumentsStepProps) {
  const [selectedFiles, setSelectedFiles] = useState<SelectedFiles>({});

  const [fileErrors, setFileErrors] = useState<FileErrors>({});

  const inputRefs = useRef<
    Partial<Record<RegistrationDocumentType, HTMLInputElement>>
  >({});

  function handleFileChange(
    type: RegistrationDocumentType,
    event: ChangeEvent<HTMLInputElement>,
  ): void {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    const validationError = validateRegistrationFile(file);

    if (validationError) {
      setSelectedFiles((currentFiles) => {
        const nextFiles = { ...currentFiles };

        delete nextFiles[type];

        return nextFiles;
      });

      setFileErrors((currentErrors) => ({
        ...currentErrors,
        [type]: validationError,
      }));

      event.target.value = "";

      return;
    }

    setSelectedFiles((currentFiles) => ({
      ...currentFiles,
      [type]: file,
    }));

    setFileErrors((currentErrors) => {
      const nextErrors = { ...currentErrors };

      delete nextErrors[type];

      return nextErrors;
    });
  }

  function submitForm(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();

    const missingDocuments = REGISTRATION_DOCUMENTS.filter(
      (document) => !selectedFiles[document.type],
    );

    if (missingDocuments.length > 0) {
      setFileErrors((currentErrors) => {
        const nextErrors = { ...currentErrors };

        for (const document of missingDocuments) {
          nextErrors[document.type] = "Selecione este documento.";
        }

        return nextErrors;
      });

      inputRefs.current[missingDocuments[0].type]?.focus();

      return;
    }

    const documents = REGISTRATION_DOCUMENTS.map((document) => ({
      tipo: document.type,
      arquivo: selectedFiles[document.type] as File,
    }));

    void onContinue(documents).catch(() => {
      inputRefs.current.CARTAO_CNPJ?.focus();
    });
  }

  function handleBack(): void {
    void onBack().catch(() => undefined);
  }

  return (
    <section aria-labelledby="documents-step-title" className="space-y-6">
      <div className="space-y-2">
        <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Upload className="size-5" />
        </div>

        <h2 id="documents-step-title" className="text-xl font-semibold">
          Envie os documentos
        </h2>

        <p className="text-sm leading-6 text-muted-foreground">
          Selecione os quatro documentos obrigatórios. São aceitos arquivos PDF,
          JPEG e PNG de até 10 MB.
        </p>
      </div>

      <form className="space-y-5" noValidate onSubmit={submitForm}>
        <div className="grid gap-4 md:grid-cols-2">
          {REGISTRATION_DOCUMENTS.map((document) => {
            const selectedFile = selectedFiles[document.type];

            const fieldError = fileErrors[document.type];

            const inputId = `document-${document.type}`;
            const errorId = `${inputId}-error`;
            const helpId = `${inputId}-help`;

            return (
              <div
                key={document.type}
                className="space-y-3 rounded-xl border bg-muted/20 p-4"
              >
                <div className="space-y-1">
                  <Label htmlFor={inputId}>{document.title}</Label>

                  <p
                    id={helpId}
                    className="text-xs leading-5 text-muted-foreground"
                  >
                    {document.description}
                  </p>
                </div>

                <Input
                  ref={(element) => {
                    if (element) {
                      inputRefs.current[document.type] = element;
                    }
                  }}
                  id={inputId}
                  type="file"
                  accept={ACCEPTED_REGISTRATION_FILE_TYPES.join(",")}
                  disabled={submitting}
                  aria-invalid={Boolean(fieldError)}
                  aria-describedby={fieldError ? errorId : helpId}
                  onChange={(event) => handleFileChange(document.type, event)}
                />

                {selectedFile && (
                  <div className="flex items-start gap-2 rounded-lg bg-emerald-500/10 p-3 text-sm">
                    <FileCheck2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />

                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {selectedFile.name}
                      </p>

                      <p className="text-xs text-muted-foreground">
                        {formatFileSize(selectedFile.size)}
                      </p>
                    </div>
                  </div>
                )}

                {fieldError && (
                  <p
                    id={errorId}
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {fieldError}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-xs leading-5 text-muted-foreground">
          O backend verificará o tipo real e o conteúdo dos documentos antes de
          aceitá-los.
        </p>

        {error && (
          <div
            role="alert"
            className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Button
            type="button"
            variant="outline"
            disabled={submitting}
            onClick={handleBack}
          >
            <ArrowLeft className="size-4" />
            Voltar
          </Button>

          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Enviando...
              </>
            ) : (
              <>
                <Upload className="size-4" />
                Enviar documentos
              </>
            )}
          </Button>
        </div>
      </form>
    </section>
  );
}
