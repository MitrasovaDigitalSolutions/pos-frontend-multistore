"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import {
    IconChevronDown,
    IconChevronUp,
    IconInfoCircle,
} from "@tabler/icons-react";
import {
    PRODUCTION_POLICY_NOTES,
    PRODUCTION_REJECT_COA_CODE,
} from "../../constants/production-constants";
import type { ProductionCalculationSummary } from "../../utils/production-calculator";

interface ProductionHppEstimationCardProps {
    summary: ProductionCalculationSummary;
}

export function ProductionHppEstimationCard({ summary }: ProductionHppEstimationCardProps) {
    const [showSkuDetail, setShowSkuDetail] = useState(false);

    const hasDifferentHpp = summary.outputBreakdowns.length > 0 && summary.minHpp !== summary.maxHpp;
    const hasDifferentSell =
        summary.outputBreakdowns.length > 0 && summary.minSellPrice !== summary.maxSellPrice;
    const hasDifferentMargin =
        summary.outputBreakdowns.length > 0 &&
        summary.minMarginKotorBahan !== summary.maxMarginKotorBahan;

    const avgMargin = summary.avgMarginKotorBahan;
    const marginColorClass =
        avgMargin < 0
            ? "text-rose-600"
            : summary.minMarginKotorBahan < 0 && summary.maxMarginKotorBahan >= 0
                ? "text-amber-700"
                : "text-emerald-700";

    return (
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
            {/* Header */}
            <div className="px-4 py-3 bg-sky-50/70 border-b border-sky-200/50 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-sky-100 text-sky-700 border border-sky-200 text-xs font-extrabold flex items-center justify-center shrink-0">
                        <IconInfoCircle size={14} />
                    </span>
                    <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                        Estimasi HPP Bahan Baku &amp; Sisa
                    </h3>
                </div>
                <Badge
                    variant="outline"
                    className="bg-sky-100/80 text-sky-800 border-sky-300/80 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full shrink-0"
                >
                    RASIO HARGA JUAL
                </Badge>
            </div>

            <div className="p-3.5 space-y-3">
                {/* 2 KPI Utama */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex flex-col justify-between gap-1 min-w-0">
                        <div className="space-y-0.5">
                            <span className="text-[10px] font-extrabold text-emerald-700 uppercase tracking-wider block">
                                HPP BAHAN BAKU / UNIT
                            </span>
                            <span className="text-base sm:text-lg font-extrabold text-emerald-900 font-mono tabular-nums whitespace-nowrap block leading-tight">
                                {formatRupiah(summary.weightedAvgHpp)}
                            </span>
                            {hasDifferentHpp && (
                                <span className="text-[10px] text-emerald-800/90 font-mono tabular-nums block leading-snug">
                                    Rentang:{" "}
                                    <span className="whitespace-nowrap">{formatRupiah(summary.minHpp)}</span> s/d{" "}
                                    <span className="whitespace-nowrap">{formatRupiah(summary.maxHpp)}</span>
                                </span>
                            )}
                        </div>
                        <span className="text-[10px] text-emerald-700/90 block">
                            Bahan {formatRupiah(summary.totalBiayaBahan)} ÷ {summary.totalQtyKotor} unit (tak masuk kas)
                        </span>
                    </div>

                    <div
                        className={`p-3 rounded-xl border flex flex-col justify-between gap-1 min-w-0 ${
                            summary.totalQtyReject > 0
                                ? "bg-rose-50/70 border-rose-200/80"
                                : "bg-slate-50/80 border-slate-200/80"
                        }`}
                    >
                        <div className="space-y-0.5">
                            <span
                                className={`text-[10px] font-extrabold uppercase tracking-wider block ${
                                    summary.totalQtyReject > 0 ? "text-rose-700" : "text-slate-500"
                                }`}
                            >
                                RUGI REJECT ({PRODUCTION_REJECT_COA_CODE})
                            </span>
                            <span
                                className={`text-base sm:text-lg font-extrabold font-mono tabular-nums whitespace-nowrap block leading-tight ${
                                    summary.totalQtyReject > 0 ? "text-rose-700" : "text-slate-900"
                                }`}
                            >
                                {formatRupiah(summary.totalRejectLoss)}
                            </span>
                        </div>
                        <span
                            className={`text-[10px] block ${
                                summary.totalQtyReject > 0 ? "text-rose-700/90" : "text-slate-400"
                            }`}
                        >
                            {summary.totalQtyReject} unit reject pada batch ini
                        </span>
                    </div>
                </div>

                {/* 3 Sub KPI: Harga Jual, Margin Kotor Bahan, Komisi Cabang */}
                <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="min-w-0 space-y-0.5">
                            <span className="text-[10px] font-bold text-slate-500 uppercase block">
                                HARGA JUAL PUSAT
                            </span>
                            {hasDifferentSell ? (
                                <div className="text-xs sm:text-sm font-extrabold text-slate-900 font-mono tabular-nums leading-snug">
                                    <span className="whitespace-nowrap">{formatRupiah(summary.minSellPrice)}</span>{" "}
                                    <span className="text-[10px] font-semibold text-slate-400">s/d</span>{" "}
                                    <span className="whitespace-nowrap">{formatRupiah(summary.maxSellPrice)}</span>
                                </div>
                            ) : (
                                <span className="text-xs sm:text-sm font-extrabold text-slate-900 font-mono tabular-nums whitespace-nowrap block">
                                    {summary.minSellPrice > 0 ? formatRupiah(summary.minSellPrice) : "Rp 0"}
                                </span>
                            )}
                        </div>

                        <div className="min-w-0 space-y-0.5">
                            <span className="text-[10px] font-bold text-slate-500 uppercase block">
                                MARGIN KOTOR BAHAN
                            </span>
                            <div
                                className={`text-xs sm:text-sm font-extrabold font-mono tabular-nums whitespace-nowrap ${marginColorClass}`}
                            >
                                {formatRupiah(avgMargin)}
                                <span className="text-[10px] font-semibold text-slate-500"> /unit</span>
                            </div>
                            {hasDifferentMargin && (
                                <div className="text-[10px] font-mono tabular-nums text-slate-500 leading-snug">
                                    <span className="whitespace-nowrap">
                                        {formatRupiah(summary.minMarginKotorBahan)}
                                    </span>{" "}
                                    s/d{" "}
                                    <span className="whitespace-nowrap">
                                        {formatRupiah(summary.maxMarginKotorBahan)}
                                    </span>
                                </div>
                            )}
                        </div>

                        <div className="min-w-0 space-y-0.5">
                            <span className="text-[10px] font-bold text-slate-500 uppercase block">
                                KOMISI CABANG
                            </span>
                            <span className="text-xs font-extrabold text-slate-800 block">
                                Di Transfer Stok
                            </span>
                        </div>
                    </div>
                    <p className="text-[10px] text-slate-500 pt-1.5 border-t border-slate-200/60">
                        {PRODUCTION_POLICY_NOTES.marginGross}
                    </p>
                </div>

                {/* Blue Banner HPP Murni Bahan Baku */}
                <div className="p-2.5 px-3 rounded-xl bg-sky-50/80 border border-sky-200/70 text-[11px] font-medium text-sky-900">
                    {PRODUCTION_POLICY_NOTES.pureRawMaterialHpp}
                </div>

                {/* Toggle Rincian per SKU */}
                {summary.outputBreakdowns.length > 0 && (
                    <div className="border border-slate-200/80 rounded-xl overflow-hidden">
                        <button
                            type="button"
                            onClick={() => setShowSkuDetail((prev) => !prev)}
                            className="w-full px-3 py-2 bg-slate-50 hover:bg-slate-100/80 flex items-center justify-between text-[11px] font-bold text-slate-700 cursor-pointer"
                        >
                            <span>Rincian HPP &amp; Margin per SKU ({summary.outputBreakdowns.length})</span>
                            {showSkuDetail ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
                        </button>
                        {showSkuDetail && (
                            <div className="overflow-x-auto border-t border-slate-200/70">
                                <table className="w-full text-left text-[11px] border-collapse min-w-[420px]">
                                    <thead className="bg-slate-50 text-[9px] font-extrabold text-slate-500 uppercase">
                                        <tr>
                                            <th className="py-1.5 px-2.5">SKU</th>
                                            <th className="py-1.5 px-2 text-center">Bagus/Rej</th>
                                            <th className="py-1.5 px-2 text-right">Jual</th>
                                            <th className="py-1.5 px-2 text-right">HPP/Unit</th>
                                            <th className="py-1.5 px-2.5 text-right">Margin</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {summary.outputBreakdowns.map((o) => (
                                            <tr key={o.productUid || o.index}>
                                                <td className="py-1.5 px-2.5 font-semibold text-slate-800 truncate max-w-[140px]">
                                                    {o.productName}
                                                </td>
                                                <td className="py-1.5 px-2 text-center font-mono">
                                                    {o.qtyGood}/{o.qtyReject}
                                                </td>
                                                <td className="py-1.5 px-2 text-right font-mono">
                                                    {formatRupiah(o.hargaJualBasis)}
                                                </td>
                                                <td className="py-1.5 px-2 text-right font-mono font-bold text-slate-900">
                                                    {formatRupiah(o.effectiveHpp)}
                                                </td>
                                                <td className="py-1.5 px-2.5 text-right font-mono font-bold text-emerald-700">
                                                    {formatRupiah(o.marginKotorBahan)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
