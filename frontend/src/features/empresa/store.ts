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
};
type DemoDocument = {
  name: string;
  size: number;
  status: "Enviado" | "Em análise" | "Validado" | "Aguardando correção";
};
type DemoState = {
  saved: string[];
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
export const useDemoStore = create<DemoState>()(
  persist(
    (set) => ({
      saved: [],
      profile: {
        name: "Horizonte Soluções Ltda.",
        cnpj: "00.000.000/0001-00",
        email: "empresa@atlas.com",
        phone: "",
        cnae: "6201501",
        city: "Belo Horizonte",
        state: "MG",
        size: "ME",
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
    { name: "atlas-demo-v1", skipHydration: true },
  ),
);
export type { Profile, DemoDocument };
