import { FileSearch } from "lucide-react";

import { RoleGate } from "@/features/auth/components/role-gate";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const ADMIN_ROLES = ["ADMIN"] as const;

export default function AdminAnalisesPage() {
  return (
    <RoleGate allow={ADMIN_ROLES}>
      <main className="flex min-h-screen items-center justify-center bg-muted/30 p-6">
        <Card className="w-full max-w-xl">
          <CardHeader>
            <div className="mb-3 flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <FileSearch className="size-6" />
            </div>

            <CardTitle>Painel de análises</CardTitle>
          </CardHeader>

          <CardContent>
            <p className="text-sm leading-6 text-muted-foreground">
              Os cadastros pendentes e as decisões administrativas serão
              implementados na ATL-1308.
            </p>
          </CardContent>
        </Card>
      </main>
    </RoleGate>
  );
}
