"use client";

import { ColumnDef } from "@tanstack/react-table";
import { formatDate } from "@/lib/date-utils";

import { Badge } from "@/components/ui/badge";
import { TruncatedText } from "@/components/ui/truncated-text";
import type { GeneralLedgerEntry } from "@/features/accounting/types";
import { formatRupiah } from "@/hooks/use-format-rupiah";

export function getUnbalancedTableColumns(): ColumnDef<GeneralLedgerEntry>[] {
    return [
        {
            accessorKey: "transaction_date",
            header: "Tanggal",
            cell: ({ row }) => (
                <span className="text-slate-600 dark:text-slate-400 text-xs whitespace-nowrap">
                    {formatDate(row.original.transaction_date, "dd MMM yyyy") || "-"}
                </span>
            ),
            size: 110,
        },
        {
            accessorKey: "kode",
            header: "Akun Asal",
            cell: ({ row }) => (
                <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-xs shrink-0">
                        {row.original.kode ?? "-"}
                    </span>
                    <TruncatedText
                        text={row.original.nama}
                        fallback=""
                        className="text-slate-500 dark:text-slate-450 text-[11px]"
                    />
                </div>
            ),
            size: 200,
        },
        {
            accessorKey: "description",
            header: "Keterangan / Referensi",
            cell: ({ row }) => (
                <div className="space-y-0.5 min-w-0">
                    <TruncatedText
                        as="p"
                        text={row.original.description}
                        className="text-slate-700 dark:text-slate-350 text-xs"
                    />
                    {row.original.reference_type && (
                        <TruncatedText
                            text={`${row.original.reference_type}: ${row.original.reference_uid || "-"}`}
                            className="text-[10px] font-mono text-slate-400 dark:text-slate-500"
                        />
                    )}
                </div>
            ),
            size: 260,
        },
        {
            accessorKey: "debit",
            header: "Debit",
            cell: ({ row }) => (
                <span className="text-emerald-600 dark:text-emerald-400 text-xs font-semibold tabular-nums text-right block">
                    {Number(row.original.debit) > 0 ? formatRupiah(Number(row.original.debit)) : "-"}
                </span>
            ),
            size: 130,
        },
        {
            accessorKey: "credit",
            header: "Kredit",
            cell: ({ row }) => (
                <span className="text-rose-600 dark:text-rose-450 text-xs font-semibold tabular-nums text-right block">
                    {Number(row.original.credit) > 0 ? formatRupiah(Number(row.original.credit)) : "-"}
                </span>
            ),
            size: 130,
        },
        {
            id: "difference",
            header: "Selisih",
            cell: ({ row }) => {
                const diff = Math.abs(Number(row.original.debit) - Number(row.original.credit));
                return (
                    <span className="text-amber-600 dark:text-amber-400 text-xs font-bold tabular-nums text-right block">
                        {formatRupiah(diff)}
                    </span>
                );
            },
            size: 130,
        },
        {
            accessorKey: "source",
            header: "Sumber",
            cell: ({ row }) =>
                row.original.source === "manual" ? (
                    <Badge className="bg-amber-50 text-amber-700 border-amber-200 text-[10px] font-semibold px-2 py-0.5 border dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/30">
                        Manual
                    </Badge>
                ) : (
                    <Badge className="bg-blue-50 text-blue-700 border-blue-200 text-[10px] font-semibold px-2 py-0.5 border dark:bg-blue-950/20 dark:text-blue-400 dark:border-blue-900/30">
                        GL
                    </Badge>
                ),
            size: 80,
        },
    ];
}
