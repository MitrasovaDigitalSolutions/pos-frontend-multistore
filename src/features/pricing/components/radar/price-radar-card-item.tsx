"use client";

import { DataTableActionButton } from "@/components/ui/data-table-actions";
import { ROUTES } from "@/constants/routes";
import { useAppRouter } from "@/hooks/use-app-router";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import {
    IconAlertTriangle,
    IconArrowDown,
    IconArrowUp,
    IconCheck,
    IconEye,
    IconRefresh,
} from "@tabler/icons-react";
import { ACTION_SUGGESTION_META } from "../../constants/pricing-constants";
import type { RadarItem } from "../../types";
import {
    formatRelativeCalculatedTime,
    formatSignedRupiah,
} from "../../utils/pricing-calculator";

interface PriceRadarCardItemProps {
    item: RadarItem;
    canCalculate: boolean;
    canApplyPrice: boolean;
    calculatingUid: string | null;
    onQuickCalculate: (productUid: string) => void;
    onQuickApplyClick: (item: RadarItem) => void;
}

export function PriceRadarCardItem({
    item,
    canCalculate,
    canApplyPrice,
    calculatingUid,
    onQuickCalculate,
    onQuickApplyClick,
}: PriceRadarCardItemProps) {
    const router = useAppRouter();
    const isApplied = item.status === "applied";
    const actionKey = item.action_suggestion ?? "uncached";
    const actionMeta = ACTION_SUGGESTION_META[actionKey];
    const showApply =
        item.action_suggestion === "increase" && !isApplied && canApplyPrice;
    const showCalculate = !item.is_fresh && canCalculate;
    const isCalculating = calculatingUid === item.product_uid;
    const isBelowTarget =
        item.actual_net_margin_percent !== null &&
        item.target_margin_percent !== null &&
        item.actual_net_margin_percent < item.target_margin_percent;

    return (
        <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-2xs flex flex-col gap-3">
            {/* Header: Product name + status */}
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                    <button
                        type="button"
                        onClick={() =>
                            router.push(
                                ROUTES.ADMIN_PRICE_RECOMMENDATION_DETAIL(
                                    item.product_uid,
                                ),
                            )
                        }
                        className="text-left group cursor-pointer w-full"
                    >
                        <div className="flex items-center gap-1 min-w-0">
                            <span className="font-bold text-xs text-slate-900 group-hover:text-emerald-700 truncate">
                                {item.nama}
                            </span>
                            {item.warnings.length > 0 && (
                                <IconAlertTriangle
                                    size={13}
                                    className="text-amber-500 shrink-0"
                                />
                            )}
                        </div>
                        <p className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
                            {item.barcode || "Tanpa barcode"}
                            {item.category_nama ? ` · ${item.category_nama}` : ""}
                        </p>
                    </button>
                </div>

                <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${
                        isApplied
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : actionMeta.badgeClass
                    }`}
                >
                    {isApplied ? "Diterapkan" : actionMeta.shortLabel}
                </span>
            </div>

            {/* 3-metric grid */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                <div className="min-w-0">
                    <p className="text-[10px] text-slate-400">Full Cost</p>
                    <p className="text-xs font-mono font-bold text-slate-900 tabular-nums truncate">
                        {formatRupiah(
                            item.full_cost_per_unit ?? item.raw_material_hpp_current,
                        )}
                    </p>
                    <p className="text-[9px] text-slate-400 truncate">
                        {item.full_cost_per_unit === null
                            ? "Hanya bahan"
                            : `Bhn ${formatRupiah(item.raw_material_hpp_current)}`}
                    </p>
                </div>

                <div className="min-w-0">
                    <p className="text-[10px] text-slate-400">Berlaku</p>
                    <p className="text-xs font-mono font-bold text-slate-800 tabular-nums truncate">
                        {formatRupiah(item.current_selling_price)}
                    </p>
                    <p
                        className={`text-[9px] font-mono font-semibold truncate ${
                            item.actual_net_margin_percent === null
                                ? "text-slate-400"
                                : isBelowTarget
                                  ? "text-rose-600"
                                  : "text-emerald-700"
                        }`}
                    >
                        {item.actual_net_margin_percent === null
                            ? "Margin —"
                            : `Margin ${item.actual_net_margin_percent.toFixed(1)}%`}
                    </p>
                </div>

                <div className="min-w-0 text-right">
                    <p className="text-[10px] text-slate-400">Rekomendasi</p>
                    <p
                        className={`text-xs font-mono font-bold tabular-nums truncate ${
                            isApplied
                                ? "text-emerald-700"
                                : actionMeta.headlineClass
                        }`}
                    >
                        {item.recommended_selling_price === null
                            ? "—"
                            : isApplied && item.applied_selling_price !== null
                              ? formatRupiah(item.applied_selling_price)
                              : formatRupiah(item.recommended_selling_price)}
                    </p>
                    {!isApplied &&
                    item.price_delta !== null &&
                    item.price_delta !== 0 ? (
                        <p
                            className={`inline-flex items-center text-[9px] font-mono font-semibold ${
                                item.price_delta > 0
                                    ? "text-rose-600"
                                    : "text-sky-600"
                            }`}
                        >
                            {item.price_delta > 0 ? (
                                <IconArrowUp size={10} className="mr-0.5" />
                            ) : (
                                <IconArrowDown size={10} className="mr-0.5" />
                            )}
                            {formatSignedRupiah(item.price_delta)}
                        </p>
                    ) : (
                        <p className="text-[9px] text-slate-400 truncate">
                            {isApplied
                                ? "Harga diterapkan"
                                : item.is_fresh
                                  ? formatRelativeCalculatedTime(item.calculated_at)
                                  : "Perlu hitung"}
                        </p>
                    )}
                </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <span className="text-[10px] text-slate-400 truncate">
                    {item.calculated_at
                        ? formatRelativeCalculatedTime(item.calculated_at)
                        : "Belum dihitung"}
                </span>

                <div className="flex items-center gap-1.5 shrink-0">
                    <DataTableActionButton
                        variant="emerald"
                        tooltip="Lihat Detail"
                        aria-label="Lihat Detail"
                        data-action="view"
                        onClick={() =>
                            router.push(
                                ROUTES.ADMIN_PRICE_RECOMMENDATION_DETAIL(
                                    item.product_uid,
                                ),
                            )
                        }
                    >
                        <IconEye size={15} />
                    </DataTableActionButton>

                    {showApply && (
                        <DataTableActionButton
                            variant="solidEmerald"
                            tooltip="Terapkan Harga Rekomendasi"
                            aria-label="Terapkan"
                            data-action="apply-price"
                            onClick={() => onQuickApplyClick(item)}
                        >
                            <IconCheck size={15} />
                        </DataTableActionButton>
                    )}

                    {showCalculate && (
                        <DataTableActionButton
                            variant="amber"
                            tooltip="Hitung Ulang Harga"
                            aria-label="Hitung"
                            data-action="calculate-price"
                            disabled={isCalculating}
                            onClick={() => onQuickCalculate(item.product_uid)}
                        >
                            <IconRefresh
                                size={15}
                                className={isCalculating ? "animate-spin" : ""}
                            />
                        </DataTableActionButton>
                    )}
                </div>
            </div>
        </div>
    );
}
