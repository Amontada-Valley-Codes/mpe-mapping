"use client";
import { useActionState } from "react";
import { refreshSessionAction } from "../server/actions";
import { Button } from "@/shared/ui/button";
export function RenewSession() {
  const [state, action, pending] = useActionState(
    refreshSessionAction,
    undefined,
  );
  return (
    <form action={action} className="mt-6 max-w-md border-t pt-6">
      <p className="mb-3 text-sm text-slate-500">
        Você também pode tentar retomar sua sessão anterior.
      </p>
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Renovando sessão…" : "Retomar sessão"}
      </Button>
      {state?.error && (
        <p className="mt-3 text-sm text-red-700" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
