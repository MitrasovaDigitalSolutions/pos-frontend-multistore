import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { ROUTES } from "@/constants/routes";
import { useAppRouter } from "@/hooks/use-app-router";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import {
    IconAlertTriangle,
    IconArrowDown,
    IconArrowUp,
} from "@tabler/icons-react";
import { ACTION_SUGGESTION_META } from "../constants/pricing-constants";
import type { RadarItem } from "../types";
import {
    formatCompactRupiah,
    formatRelativeCalculatedTime,
    formatSignedRupiah,
} from "../utils/pricing-calculator";

export function useRadarColumns(): ColumnDef<RadarItem>[] {
    const router = useAppRouter();

    return useMemo<ColumnDef<RadarItem>[]>(
        () => [
            {
                accessorKey: "nama",
                header: "Produk Jadi",
                size: 230,
                cell: ({ row }) => {
                    const item = row.original;
                    return (
                        <div className="flex items-start gap-1.5 min-w-0">
                            <button
                                type="button"
                                onClick={() =>
                                    router.push(
                                        ROUTES.ADMIN_PRICE_RECOMMENDATION_DETAIL(
                                            item.product_uid,
                                        ),
                                    )
                                }
                                className="text-left min-w-0 group cursor-pointer"
                            >
                                <span className="font-bold text-slate-900 group-hover:text-emerald-700 transition-colors block truncate">
                                    {item.nama}
                                </span>
                                <span className="text-[11px] text-slate-500 block truncate">
                                    {item.barcode || "Tanpa barcode"}
                                    {item.category_nama ? ` · ${item.category_nama}` : ""}
                                </span>
                            </button>
                            {item.warnings.length > 0 && (
                                <TooltipProvider delayDuration={150}>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <span className="text-amber-500 shrink-0 mt-0.5 cursor-help">
                                                <IconAlertTriangle size={14} />
                                            </span>
                                        </TooltipTrigger>
                                        <TooltipContent side="top" className="max-w-xs text-xs">
                                            {item.warnings[0].message}
                                        </TooltipContent>
                                    </Tooltip>
                                </TooltipProvider>
                            )}
                        </div>
                    );
                },
            },
            {
                accessorKey: "full_cost_per_unit",
                header: "Full Cost / Unit",
                meta: {
                    headerClassName: "text-right",
                    cellClassName: "text-right",
                },
                cell: ({ row }) => {
                    const item = row.original;
                    const hasFullCost = item.full_cost_per_unit !== null;
                    const fullCostDelta =
                        hasFullCost && item.previous_full_cost_per_unit !== null
                            ? Number(item.full_cost_per_unit) -
                              Number(item.previous_full_cost_per_unit)
                            : null;

                    if (!hasFullCost) {
                        return (
                            <div className="space-y-0.5">
                                <span className="font-mono text-slate-600 font-semibold tabular-nums">
                                    {formatRupiah(item.raw_material_hpp_current)}
                                </span>
                                <span className="text-[10px] text-slate-400 block">
                                    Hanya HPP bahan
                                </span>
                            </div>
                        );
                    }

                    return (
                        <div className="space-y-0.5">
                            <div className="inline-flex items-center justify-end gap-1.5">
                                <span className="font-mono font-extrabold text-slate-900 tabular-nums">
                                    {formatRupiah(item.full_cost_per_unit ?? 0)}
                                </span>
                                {fullCostDelta !== null && fullCostDelta !== 0 && (
                                    <span
                                        className={`text-[10px] font-mono font-bold ${
                                            fullCostDelta > 0
                                                ? "text-rose-600"
                                                : "text-emerald-600"
                                        }`}
                                    >
                                        ({formatSignedRupiah(fullCostDelta)})
                                    </span>
                                )}
                            </div>
                            <span className="text-[10px] text-slate-400 block font-mono tabular-nums">
                                Bhn {formatCompactRupiah(item.raw_material_hpp_current)} · Pss{" "}
                                {formatCompactRupiah(item.direct_production_cost_per_unit)} · Bln{" "}
                                {formatCompactRupiah(item.general_overhead_per_unit)}
                            </span>
                        </div>
                    );
                },
            },
            {
                accessorKey: "current_selling_price",
                header: "Harga Berlaku",
                meta: {
                    headerClassName: "text-right",
                    cellClassName: "text-right font-mono font-semibold text-slate-800 tabular-nums",
                },
                cell: ({ row }) => formatRupiah(row.original.current_selling_price),
            },
            {
                accessorKey: "actual_net_margin_percent",
                header: "Margin",
                meta: {
                    headerClassName: "text-right",
                    cellClassName: "text-right font-mono tabular-nums",
                },
                cell: ({ row }) => {
                    const item = row.original;
                    if (item.actual_net_margin_percent === null) {
                        return <span className="text-slate-400">—</span>;
                    }
                    const isBelowTarget =
                        item.target_margin_percent !== null &&
                        item.actual_net_margin_percent < item.target_margin_percent;

                    return (
                        <div className="space-y-0.5">
                            <span
                                className={`font-extrabold ${
                                    isBelowTarget ? "text-rose-600" : "text-emerald-700"
                                }`}
                            >
                                {item.actual_net_margin_percent.toFixed(1)}%
                            </span>
                            {item.target_margin_percent !== null && (
                                <span className="text-[10px] text-slate-400 block">
                                    Target {item.target_margin_percent.toFixed(1)}%
                                </span>
                            )}
                        </div>
                    );
                },
            },
            {
                accessorKey: "recommended_selling_price",
                header: "Rekomendasi",
                meta: {
                    headerClassName: "text-right",
                    cellClassName: "text-right font-mono tabular-nums",
                },
                cell: ({ row }) => {
                    const item = row.original;
                    if (item.recommended_selling_price === null) {
                        return <span className="text-slate-400">—</span>;
                    }
                    const actionKey = item.action_suggestion ?? "uncached";
                    const actionMeta = ACTION_SUGGESTION_META[actionKey];

                    return (
                        <div className="space-y-0.5">
                            <span className={`font-extrabold ${actionMeta.headlineClass}`}>
                                {formatRupiah(item.recommended_selling_price)}
                            </span>
                            {item.price_delta !== null && item.price_delta !== 0 && (
                                <span
                                    className={`block text-[10px] font-bold ${
                                        item.price_delta > 0
                                            ? "text-rose-600"
                                            : "text-sky-600"
                                    }`}
                                >
                                    {item.price_delta > 0 ? (
                                        <IconArrowUp size={11} className="inline mr-0.5" />
                                    ) : (
                                        <IconArrowDown size={11} className="inline mr-0.5" />
                                    )}
                                    {formatSignedRupiah(item.price_delta)}
                                </span>
                            )}
                        </div>
                    );
                },
            },
            {
                accessorKey: "action_suggestion",
                header: "Status",
                meta: {
                    headerClassName: "text-center",
                    cellClassName: "text-center",
                },
                cell: ({ row }) => {
                    const item = row.original;
                    const actionKey = item.action_suggestion ?? "uncached";
                    const actionMeta = ACTION_SUGGESTION_META[actionKey];

                    return (
                        <div className="inline-flex flex-col items-center gap-0.5">
                            <span
                                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${actionMeta.badgeClass}`}
                            >
                                {actionMeta.shortLabel}
                            </span>
                            <span className="text-[10px] text-slate-400 whitespace-nowrap">
                                {item.status === "applied"
                                    ? "Sudah Diterapkan"
                                    : item.is_fresh
                                      ? formatRelativeCalculatedTime(item.calculated_at)
                                      : item.calculated_at
                                        ? "Perlu hitung ulang"
                                        : "Belum dihitung"}
                            </span>
                        </div>
                    );
                },
            },
        ],
        [router],
    );
}
