"use client";

import { useState } from "react";
import { Bell, CheckCircle2, Moon, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ConfiguracoesContent() {
  const [nome, setNome] = useState("Analista Atlas");
  const [email, setEmail] = useState("atlas.ce");
  const [notificacoes, setNotificacoes] = useState(true);
  const [salvo, setSalvo] = useState(false);

  // Ainda não há endpoint de perfil/preferências no backend real — o
  // formulário funciona apenas localmente, com feedback visual de
  // sucesso, em vez de persistir silenciosamente ou não dar retorno.
  function salvarConfiguracoes() {
    setSalvo(true);
    window.setTimeout(() => setSalvo(false), 2500);
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Configurações
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Gerencie preferências e informações da sua conta.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <UserRound className="size-5" />
              </div>

              <div>
                <CardTitle className="text-base">
                  Perfil
                </CardTitle>

                <p className="mt-1 text-sm text-muted-foreground">
                  Informações básicas do usuário.
                </p>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="nome">
                Nome
              </Label>

              <Input
                id="nome"
                value={nome}
                onChange={(event) =>
                  setNome(event.target.value)
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">
                Identificação
              </Label>

              <Input
                id="email"
                value={email}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
              />
            </div>

            <Button onClick={salvarConfiguracoes} className="gap-2">
              {salvo ? <CheckCircle2 className="size-4" /> : null}
              {salvo ? "Salvo" : "Salvar alterações"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Bell className="size-5" />
              </div>

              <div>
                <CardTitle className="text-base">
                  Notificações
                </CardTitle>

                <p className="mt-1 text-sm text-muted-foreground">
                  Controle quais alertas deseja receber.
                </p>
              </div>
            </div>
          </CardHeader>

          <CardContent>
            <button
              type="button"
              onClick={() =>
                setNotificacoes((atual) => !atual)
              }
              className="flex w-full items-center justify-between rounded-lg border p-4 text-left"
            >
              <div>
                <p className="text-sm font-medium">
                  Novos editais
                </p>

                <p className="mt-1 text-xs text-muted-foreground">
                  Receber alertas sobre novas oportunidades cadastradas.
                </p>
              </div>

              <div
                className={`relative h-6 w-11 rounded-full transition-colors ${
                  notificacoes
                    ? "bg-primary"
                    : "bg-muted"
                }`}
              >
                <span
                  className={`absolute top-1 size-4 rounded-full bg-background transition-transform ${
                    notificacoes
                      ? "translate-x-6"
                      : "translate-x-1"
                  }`}
                />
              </div>
            </button>
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Moon className="size-5" />
              </div>

              <div>
                <CardTitle className="text-base">
                  Aparência
                </CardTitle>

                <p className="mt-1 text-sm text-muted-foreground">
                  O tema claro e escuro pode ser alterado pelo botão no cabeçalho.
                </p>
              </div>
            </div>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}