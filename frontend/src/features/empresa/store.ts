"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
type Profile = {
  name: string;
  cnpj: string;
  email: string;
  phone: string;
  cnae: string;
  city: string;
  state: string;
  size: "ME" | "EPP" | "Outros";
  /** CNAEs da empresa (o primeiro é o principal). Até 10. */
  cnaes?: { cod: string; desc: string }[];
};
type DemoDocument = {
  name: string;
  size: number;
  status: "Enviado" | "Em análise" | "Validado" | "Aguardando correção";
};
/** Igual a /alertas/preferencias: desligado por padrão (opt-in). */
export type AlertPrefs = {
  ativo: boolean;
  frequencia: "DIARIA" | "SEMANAL";
};
type DemoState = {
  saved: string[];
  clearSaved: () => void;
  tags: string[];
  setTags: (tags: string[]) => void;
  alerts: AlertPrefs;
  setAlerts: (alerts: AlertPrefs) => void;
  profile: Profile;
  documents: DemoDocument[];
  paid: boolean;
  validation: string;
  setValidation: (status: string) => void;
  validateDocuments: () => void;
  digest: boolean;
  reviews: Record<string, string>;
  audit: { text: string; time: string }[];
  toggleSaved: (id: string) => void;
  updateProfile: (p: Profile) => void;
  addDocument: (d: DemoDocument) => void;
  setPaid: (v: boolean) => void;
  setDigest: (v: boolean) => void;
  review: (id: string, status: string, reason: string) => void;
};
const SUPORTE_TI = {
  cod: "6209-1/00",
  desc: "Suporte técnico, manutenção e outros serviços em tecnologia da informação",
};
export const useDemoStore = create<DemoState>()(
  persist(
    (set) => ({
      saved: [],
      clearSaved: () => set({ saved: [] }),
      tags: [],
      setTags: (tags) => set({ tags }),
      alerts: { ativo: false, frequencia: "DIARIA" },
      setAlerts: (alerts) => set({ alerts, digest: alerts.ativo }),
      profile: {
        name: "Horizonte Soluções Ltda.",
        cnpj: "41.882.305/0001-19",
        email: "empresa@atlas.com",
        phone: "",
        cnae: "6201501",
        city: "Fortaleza",
        state: "CE",
        size: "ME",
        cnaes: [
          { cod: "6201-5/01", desc: "Desenvolvimento de programas de computador sob encomenda" },
          { cod: "4751-2/01", desc: "Comércio varejista de equipamentos de informática" },
          { ...SUPORTE_TI },
        ],
      },
      documents: [],
      paid: false,
      validation: "validado",
      setValidation: (validation) => set({ validation }),
      validateDocuments: () =>
        set((s) => ({
          validation: "validado",
          documents: s.documents.map((d) => ({
            ...d,
            status: "Validado" as const,
          })),
        })),
      digest: true,
      reviews: {},
      audit: [],
      toggleSaved: (id) =>
        set((s) => ({
          saved: s.saved.includes(id)
            ? s.saved.filter((x) => x !== id)
            : [...s.saved, id],
        })),
      updateProfile: (profile) => set({ profile }),
      addDocument: (document) =>
        set((s) => ({
          documents: [
            ...s.documents.filter((d) => d.name !== document.name),
            document,
          ],
        })),
      setPaid: (paid) => set({ paid }),
      setDigest: (digest) => set({ digest }),
      review: (id, status, reason) =>
        set((s) => ({
          reviews: { ...s.reviews, [id]: status },
          audit: [
            {
              text: `${id}: ${status}. ${reason}`,
              time: new Date().toISOString(),
            },
            ...s.audit,
          ],
        })),
    }),
    {
      name: "atlas-demo-v1",
      skipHydration: true,
      version: 2,
      // v1: a empresa de exemplo passou a ser de Fortaleza/CE, com CNPJ de exemplo
      // igual ao do painel do administrador. Só troca se ainda estiver o padrão antigo.
      // v2: o CNAE de papelaria saiu (a empresa é de tecnologia) e entrou o de suporte em TI.
      migrate: (state, version) => {
        const s = state as DemoState;
        if (version < 1 && s?.profile) {
          if (s.profile.cnpj === "00.000.000/0001-00")
            s.profile = { ...s.profile, cnpj: "41.882.305/0001-19" };
          if (s.profile.city === "Belo Horizonte" && s.profile.state === "MG")
            s.profile = { ...s.profile, city: "Fortaleza", state: "CE" };
        }
        if (version < 2 && s?.profile?.cnaes)
          s.profile = {
            ...s.profile,
            cnaes: s.profile.cnaes.map((c) =>
              c.cod === "4761-0/03" ? { ...SUPORTE_TI } : c,
            ),
          };
        return s;
      },
    },
  ),
);
export type { Profile, DemoDocument };
