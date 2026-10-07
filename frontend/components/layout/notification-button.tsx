"use client";

import { BellIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

export function NotificationButton() {
  return (
    <Button
      variant="ghost"
      size="icon"
      title="Notificações"
      aria-label="Notificações"
    >
      <BellIcon className="size-4" />
    </Button>
  );
}