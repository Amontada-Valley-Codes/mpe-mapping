"use client";
import { createColumnHelper } from "@tanstack/react-table";
import { DataTable, dataTableFeatures } from "@/shared/components/data-table";
import { currency } from "@/shared/config/product";
import type { ContractRecord } from "../types";
const helper = createColumnHelper<typeof dataTableFeatures, ContractRecord>();
const columns = helper.columns([
  helper.accessor("id", { header: "Processo" }),
  helper.accessor("city", { header: "Município" }),
  helper.accessor("state", { header: "UF" }),
  helper.accessor("category", { header: "Categoria" }),
  helper.accessor("size", { header: "Porte" }),
  helper.accessor("value", {
    header: "Valor contratado",
    cell: (info) => currency(info.getValue()),
  }),
]);
export function ContractTable({ data }: { data: ContractRecord[] }) {
  return (
    <DataTable data={data} columns={columns} title="Registros do recorte" />
  );
}
