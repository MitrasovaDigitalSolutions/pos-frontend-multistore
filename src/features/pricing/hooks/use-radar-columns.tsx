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
    IconInfoCircle,
} from "@tabler/icons-react";
import { ACTION_SUGGESTION_META } from "../constants/pricing-constants";
import type { RadarItem } from "../types";
import {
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
                size: 240,
                cell: ({ row }) => {
                    const item = row.original;
                    const subtitle = `${item.barcode || "Tanpa barcode"}${
                        item.category_nama ? ` · ${item.category_nama}` : ""
                    }`;

                    return (
                        <div className="flex items-start gap-1.5 max-w-[220px] min-w-0">
                            <button
                                type="button"
                                onClick={() =>
                                    router.push(
                                        ROUTES.ADMIN_PRICE_RECOMMENDATION_DETAIL(
                                            item.product_uid,
                                        ),
                                    )
                                }
                                className="text-left min-w-0 flex-1 group cursor-pointer"
                            >
                                <TooltipProvider delayDuration={200}>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <span className="font-semibold text-slate-800 group-hover:text-emerald-700 transition-colors block truncate">
                                                {item.nama}
                                            </span>
                                        </TooltipTrigger>
                                        <TooltipContent side="top" className="max-w-xs text-xs">
                                            {item.nama}
                                        </TooltipContent>
                                    </Tooltip>
                                </TooltipProvider>
                                <span className="text-[11px] text-slate-400 font-mono block truncate">
                                    {subtitle}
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
                size: 165,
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
                            <div className="flex flex-col items-end gap-0.5">
                                <span className="font-mono font-semibold text-slate-600 tabular-nums whitespace-nowrap">
                                    {formatRupiah(item.raw_material_hpp_current)}
                                </span>
                                <span className="text-[10px] text-slate-400 whitespace-nowrap">
                                    Hanya HPP bahan
                                </span>
                            </div>
                        );
                    }

                    const hasAdditionalLayers =
                        Number(item.direct_production_cost_per_unit || 0) > 0 ||
                        Number(item.general_overhead_per_unit || 0) > 0;

                    return (
                        <TooltipProvider delayDuration={150}>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <div className="inline-flex flex-col items-end gap-0.5 cursor-help">
                                        <span className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
                                            <span className="font-mono font-bold text-slate-900 tabular-nums">
                                                {formatRupiah(item.full_cost_per_unit ?? 0)}
                                            </span>
                                            <IconInfoCircle
                                                size={12}
                                                className="text-slate-400 shrink-0"
                                            />
                                        </span>
                                        {fullCostDelta !== null && fullCostDelta !== 0 ? (
                                            <span
                                                className={`text-[10px] font-mono font-semibold tabular-nums whitespace-nowrap ${
                                                    fullCostDelta > 0
                                                        ? "text-rose-600"
                                                        : "text-emerald-600"
                                                }`}
                                            >
                                                {formatSignedRupiah(fullCostDelta)} vs lama
                                            </span>
                                        ) : hasAdditionalLayers ? (
                                            <span className="text-[10px] font-mono text-slate-400 tabular-nums whitespace-nowrap">
                                                Bhn {formatRupiah(item.raw_material_hpp_current)}
                                            </span>
                                        ) : (
                                            <span className="text-[10px] text-slate-400 whitespace-nowrap">
                                                100% Bahan Baku
                                            </span>
                                        )}
                                    </div>
                                </TooltipTrigger>
                                <TooltipContent
                                    side="top"
                                    align="end"
                                    className="w-60 p-2.5 text-xs space-y-1.5"
                                >
                                    <p className="font-bold text-[11px] border-b border-white/15 pb-1">
                                        Rincian Full Cost / Unit
                                    </p>
                                    <div className="flex justify-between gap-3 font-mono text-[11px]">
                                        <span className="opacity-80">Bahan Baku</span>
                                        <span>{formatRupiah(item.raw_material_hpp_current)}</span>
                                    </div>
                                    <div className="flex justify-between gap-3 font-mono text-[11px]">
                                        <span className="opacity-80">Biaya Proses</span>
                                        <span>
                                            {formatRupiah(item.direct_production_cost_per_unit ?? 0)}
                                        </span>
                                    </div>
                                    <div className="flex justify-between gap-3 font-mono text-[11px]">
                                        <span className="opacity-80">Biaya Bulanan</span>
                                        <span>{formatRupiah(item.general_overhead_per_unit ?? 0)}</span>
                                    </div>
                                    <div className="flex justify-between gap-3 font-mono font-bold text-[11px] border-t border-white/15 pt-1">
                                        <span>Total Full Cost</span>
                                        <span>{formatRupiah(item.full_cost_per_unit ?? 0)}</span>
                                    </div>
                                    {item.previous_full_cost_per_unit !== null && (
                                        <div className="flex justify-between gap-3 font-mono text-[10px] opacity-75">
                                            <span>Sebelumnya</span>
                                            <span>
                                                {formatRupiah(item.previous_full_cost_per_unit)}
                                            </span>
                                        </div>
                                    )}
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    );
                },
            },
            {
                accessorKey: "current_selling_price",
                header: "Harga Berlaku",
                size: 125,
                meta: {
                    headerClassName: "text-right",
                    cellClassName:
                        "text-right font-mono font-bold text-slate-800 tabular-nums whitespace-nowrap",
                },
                cell: ({ row }) => formatRupiah(row.original.current_selling_price),
            },
            {
                accessorKey: "actual_net_margin_percent",
                header: "Margin",
                size: 115,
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
                        <div className="flex flex-col items-end gap-0.5">
                            <span
                                className={`font-bold whitespace-nowrap ${
                                    isBelowTarget ? "text-rose-600" : "text-emerald-700"
                                }`}
                            >
                                {item.actual_net_margin_percent.toFixed(1)}%
                            </span>
                            {item.target_margin_percent !== null && (
                                <span className="text-[10px] text-slate-400 whitespace-nowrap">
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
                size: 140,
                meta: {
                    headerClassName: "text-right",
                    cellClassName: "text-right font-mono tabular-nums",
                },
                cell: ({ row }) => {
                    const item = row.original;
                    if (item.recommended_selling_price === null) {
                        return <span className="text-slate-400">—</span>;
                    }

                    if (
                        item.status === "applied" &&
                        item.applied_selling_price !== null
                    ) {
                        return (
                            <div className="flex flex-col items-end gap-0.5">
                                <span className="font-bold text-emerald-700 whitespace-nowrap">
                                    {formatRupiah(item.applied_selling_price)}
                                </span>
                                <span className="text-[10px] font-sans text-slate-400 whitespace-nowrap">
                                    Harga diterapkan
                                </span>
                            </div>
                        );
                    }

                    const actionKey = item.action_suggestion ?? "uncached";
                    const actionMeta = ACTION_SUGGESTION_META[actionKey];

                    return (
                        <div className="flex flex-col items-end gap-0.5">
                            <span
                                className={`font-bold whitespace-nowrap ${actionMeta.headlineClass}`}
                            >
                                {formatRupiah(item.recommended_selling_price)}
                            </span>
                            {item.price_delta !== null && item.price_delta !== 0 && (
                                <span
                                    className={`inline-flex items-center text-[10px] font-semibold whitespace-nowrap ${
                                        item.price_delta > 0
                                            ? "text-rose-600"
                                            : "text-sky-600"
                                    }`}
                                >
                                    {item.price_delta > 0 ? (
                                        <IconArrowUp size={11} className="mr-0.5 shrink-0" />
                                    ) : (
                                        <IconArrowDown size={11} className="mr-0.5 shrink-0" />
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
                size: 135,
                meta: {
                    headerClassName: "text-center",
                    cellClassName: "text-center",
                },
                cell: ({ row }) => {
                    const item = row.original;
                    const isApplied = item.status === "applied";
                    const actionKey = item.action_suggestion ?? "uncached";
                    const actionMeta = ACTION_SUGGESTION_META[actionKey];

                    return (
                        <div className="inline-flex flex-col items-center gap-0.5">
                            <span
                                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border whitespace-nowrap ${
                                    isApplied
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : actionMeta.badgeClass
                                }`}
                            >
                                {isApplied ? "Diterapkan" : actionMeta.shortLabel}
                            </span>
                            <span className="text-[10px] text-slate-400 whitespace-nowrap">
                                {isApplied
                                    ? formatRelativeCalculatedTime(item.calculated_at)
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
