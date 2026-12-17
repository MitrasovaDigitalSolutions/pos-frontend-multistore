"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { StatusBadge } from "@/components/ui/status-badge";
import { Badge } from "@/components/ui/badge";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { formatToReadableDate } from "@/lib/date-utils";
import type { Production } from "../types";

export function useProductionColumns(): ColumnDef<Production>[] {
    return useMemo<ColumnDef<Production>[]>(
        () => [
            {
                accessorKey: "nomor_produksi",
                header: "No. Produksi",
                cell: ({ row }) => (
                    <div className="flex flex-col gap-0.5">
                        <span className="font-mono font-bold text-slate-800 text-xs">
                            {row.original.nomor_produksi}
                        </span>
                        {row.original.catatan && (
                            <span className="text-[10px] text-slate-400 truncate max-w-[160px]" title={row.original.catatan}>
                                {row.original.catatan}
                            </span>
                        )}
                    </div>
                ),
                size: 180,
            },
            {
                accessorKey: "tanggal",
                header: "Tanggal / Periode",
                cell: ({ row }) => {
                    const tglMulai = row.original.tanggal_mulai || row.original.tanggal;
                    const tglSelesai = row.original.tanggal_selesai;
                    return (
                        <div className="flex flex-col gap-0.5">
                            <span className="text-xs text-slate-700 font-medium">
                                {formatToReadableDate(tglMulai)}
                            </span>
                            {tglSelesai ? (
                                <span className="text-[10px] text-slate-400">
                                    Selesai: {formatToReadableDate(tglSelesai)}
                                </span>
                            ) : row.original.status === "draft" ? (
                                <span className="text-[10px] text-amber-600 font-medium">
                                    Draft (Belum Selesai)
                                </span>
                            ) : null}
                        </div>
                    );
                },
                size: 150,
            },
            {
                id: "materials_summary",
                header: "Bahan & Biaya",
                cell: ({ row }) => {
                    const materials = row.original.materials || [];
                    const totalBahan = Number(row.original.total_biaya_bahan || 0);
                    const totalPotongKas = Number(row.original.total_biaya_tambahan || 0);
                    return (
                        <div className="flex flex-col gap-0.5">
                            <span className="font-semibold text-slate-800 text-xs font-mono">
                                Bahan: {formatRupiah(totalBahan)}
                            </span>
                            <span className="text-[10px] text-slate-500">
                                {materials.length} Bahan
                                {totalPotongKas > 0 ? (
                                    <span className="text-indigo-700 font-semibold font-mono">
                                        {" · "}Potong Kas: {formatRupiah(totalPotongKas)}
                                    </span>
                                ) : null}
                            </span>
                        </div>
                    );
                },
                size: 210,
            },
            {
                id: "outputs_summary",
                header: "Hasil Barang Jadi",
                cell: ({ row }) => {
                    const outputs = row.original.outputs || [];
                    const totalBagus = outputs.reduce((sum, o) => sum + Number(o.kuantitas || 0), 0);
                    const totalReject =
                        row.original.total_qty_reject ??
                        outputs.reduce((sum, o) => sum + Number(o.reject_kuantitas || 0), 0);
                    return (
                        <div className="flex flex-col gap-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-emerald-700 text-xs">
                                    {totalBagus} Unit
                                </span>
                                {totalReject > 0 && (
                                    <Badge
                                        variant="outline"
                                        className="bg-rose-50 text-rose-700 border-rose-200 text-[9px] px-1.5 py-0 font-bold"
                                    >
                                        +{totalReject} Reject
                                    </Badge>
                                )}
                            </div>
                            <span className="text-[10px] text-slate-400">
                                {outputs.length} SKU / Varian
                            </span>
                        </div>
                    );
                },
                size: 170,
            },
            {
                id: "operator",
                header: "Operator",
                cell: ({ row }) => (
                    <span className="text-xs text-slate-600">
                        {row.original.user?.name || "-"}
                    </span>
                ),
                size: 130,
            },
            {
                accessorKey: "status",
                header: "Status",
                meta: {
                    headerClassName: "text-center",
                    cellClassName: "text-center",
                },
                cell: ({ row }) => <StatusBadge status={row.original.status} />,
                size: 110,
            },
        ],
        [],
    );
}
