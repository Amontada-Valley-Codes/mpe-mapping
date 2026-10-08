"use client";
import { Feedback } from "@/shared/components/Feedback";
export default function ErrorPage({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <main className="mx-auto w-full max-w-3xl p-8">
      <Feedback
        error
        title="Não foi possível carregar esta página"
        description="Tente novamente em instantes."
        retry={reset}
      />
    </main>
  );
}
