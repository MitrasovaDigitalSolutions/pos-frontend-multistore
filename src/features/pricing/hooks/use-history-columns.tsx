import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { formatToReadableDate } from "@/lib/date-utils";
import { PRICE_LOG_SOURCE_LABELS } from "../constants/pricing-constants";
import type { ProductPriceLog, ProductPriceRecommendation } from "../types";

export function usePriceHistoryColumns(): ColumnDef<ProductPriceRecommendation>[] {
    return useMemo<ColumnDef<ProductPriceRecommendation>[]>(
        () => [
            {
                accessorKey: "calculated_at",
                header: "Tanggal Hitung",
                size: 165,
                cell: ({ row }) => (
                    <span className="text-slate-700 whitespace-nowrap">
                        {formatToReadableDate(row.original.calculated_at)}
                    </span>
                ),
            },
            {
                accessorKey: "lookback_days",
                header: "Rentang",
                size: 95,
                cell: ({ row }) => (
                    <span className="text-slate-500 whitespace-nowrap">
                        {row.original.lookback_days} Hari
                    </span>
                ),
            },
            {
                accessorKey: "full_cost_per_unit",
                header: "Full Cost",
                size: 135,
                meta: {
                    headerClassName: "text-right",
                    cellClassName: "text-right font-mono font-semibold text-slate-900 tabular-nums",
                },
                cell: ({ row }) => formatRupiah(row.original.full_cost_per_unit),
            },
            {
                accessorKey: "recommended_selling_price",
                header: "Harga Saran",
                size: 135,
                meta: {
                    headerClassName: "text-right",
                    cellClassName: "text-right font-mono font-bold text-emerald-700 tabular-nums",
                },
                cell: ({ row }) => formatRupiah(row.original.recommended_selling_price),
            },
            {
                accessorKey: "applied_selling_price",
                header: "Harga Final",
                size: 135,
                meta: {
                    headerClassName: "text-right",
                    cellClassName: "text-right font-mono font-bold text-slate-900 tabular-nums",
                },
                cell: ({ row }) =>
                    row.original.applied_selling_price
                        ? formatRupiah(row.original.applied_selling_price)
                        : "—",
            },
            {
                accessorKey: "status",
                header: "Status",
                size: 130,
                meta: {
                    headerClassName: "text-center",
                    cellClassName: "text-center",
                },
                cell: ({ row }) => {
                    const status = row.original.status;
                    return (
                        <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${
                                status === "applied"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : status === "superseded"
                                      ? "bg-slate-100 text-slate-500 border-slate-200"
                                      : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}
                        >
                            {status === "applied"
                                ? "Diterapkan"
                                : status === "superseded"
                                  ? "Digantikan"
                                  : "Draft Hitungan"}
                        </span>
                    );
                },
            },
            {
                id: "processedBy",
                header: "Diproses Oleh",
                size: 150,
                cell: ({ row }) => (
                    <span className="text-slate-600 truncate block max-w-[130px]">
                        {row.original.applied_by?.name ||
                            row.original.calculated_by?.name ||
                            "—"}
                    </span>
                ),
            },
        ],
        [],
    );
}

export function usePriceLogColumns(): ColumnDef<ProductPriceLog>[] {
    return useMemo<ColumnDef<ProductPriceLog>[]>(
        () => [
            {
                accessorKey: "created_at",
                header: "Waktu",
                size: 165,
                cell: ({ row }) => (
                    <span className="text-slate-700 whitespace-nowrap">
                        {formatToReadableDate(row.original.created_at)}
                    </span>
                ),
            },
            {
                id: "storeName",
                header: "Toko",
                size: 150,
                cell: ({ row }) => (
                    <span className="text-slate-700 font-semibold truncate block max-w-[130px]">
                        {row.original.store?.nama || "Toko Aktif"}
                    </span>
                ),
            },
            {
                accessorKey: "sumber",
                header: "Sumber",
                size: 145,
                cell: ({ row }) => {
                    const sumber = row.original.sumber;
                    return (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
                            {(sumber && PRICE_LOG_SOURCE_LABELS[sumber]) ||
                                sumber ||
                                "Sistem"}
                        </span>
                    );
                },
            },
            {
                id: "avgCostChange",
                header: "Modal Rata-rata",
                size: 185,
                meta: {
                    headerClassName: "text-right",
                    cellClassName: "text-right font-mono text-[11px] text-slate-700 tabular-nums whitespace-nowrap",
                },
                cell: ({ row }) => {
                    const log = row.original;
                    if (
                        log.harga_beli_avg_lama === null &&
                        log.harga_beli_avg_baru === null
                    ) {
                        return "—";
                    }
                    return `${formatRupiah(log.harga_beli_avg_lama ?? 0)} → ${formatRupiah(
                        log.harga_beli_avg_baru ?? 0,
                    )}`;
                },
            },
            {
                id: "sellingPriceChange",
                header: "Harga Jual",
                size: 185,
                meta: {
                    headerClassName: "text-right",
                    cellClassName: "text-right font-mono text-[11px] font-bold text-slate-900 tabular-nums whitespace-nowrap",
                },
                cell: ({ row }) => {
                    const log = row.original;
                    if (log.harga_jual_lama === null && log.harga_jual_baru === null) {
                        return "—";
                    }
                    return `${formatRupiah(log.harga_jual_lama ?? 0)} → ${formatRupiah(
                        log.harga_jual_baru ?? 0,
                    )}`;
                },
            },
            {
                accessorKey: "catatan",
                header: "Catatan",
                size: 210,
                cell: ({ row }) => (
                    <span className="text-slate-600 max-w-[190px] truncate block">
                        {row.original.catatan || "—"}
                    </span>
                ),
            },
            {
                id: "userName",
                header: "Pengguna",
                size: 130,
                cell: ({ row }) => (
                    <span className="text-slate-600 truncate block max-w-[110px]">
                        {row.original.user?.name || "—"}
                    </span>
                ),
            },
        ],
        [],
    );
}
