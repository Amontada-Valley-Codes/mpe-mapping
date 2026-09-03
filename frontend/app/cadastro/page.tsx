import { ArrowLeft, ClipboardList } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function CadastroPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 p-6">
      <Card className="w-full max-w-xl">
        <CardHeader>
          <div className="mb-3 flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ClipboardList className="size-6" />
          </div>

          <CardTitle>Cadastro da empresa</CardTitle>
        </CardHeader>

        <CardContent className="space-y-5">
          <p className="text-sm leading-6 text-muted-foreground">
            O cadastro público em etapas será implementado na ATL-1302.
          </p>

          <Button variant="outline" render={<Link href="/login" />}>
            <ArrowLeft className="size-4" />
            Voltar para o login
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}