"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import {
    IconCheck,
    IconDeviceFloppy,
    IconLoader2,
    IconScale,
} from "@tabler/icons-react";
import type { ProductionCalculationSummary } from "../../utils/production-calculator";

interface ProductionSummaryCardProps {
    summary: ProductionCalculationSummary;
    materialsCount: number;
    outputsCount: number;
    isPending: boolean;
    isEdit?: boolean;
    onSaveDraft?: () => void;
    onComplete?: () => void;
}

export function ProductionSummaryCard({
    summary,
    materialsCount,
    outputsCount,
    isPending,
    isEdit = false,
    onSaveDraft,
    onComplete,
}: ProductionSummaryCardProps) {
    const canSubmit = materialsCount > 0 && outputsCount > 0;
    const hppDisplay =
        summary.minHpp !== summary.maxHpp && summary.outputBreakdowns.length > 0
            ? `${formatRupiah(summary.minHpp)}–${formatRupiah(summary.maxHpp)}`
            : formatRupiah(summary.weightedAvgHpp);

    return (
        <div className="sticky bottom-3 z-20 bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl p-3 px-4 shadow-xl flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
            {/* KPI Chips (5 metrics matching Screenshot 2) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 flex-1">
                <div className="px-2.5 py-1.5 rounded-xl bg-amber-50/70 border border-amber-200/70">
                    <span className="text-[9px] font-extrabold text-amber-700 uppercase block leading-none mb-1">
                        BAHAN BAKU
                    </span>
                    <span className="text-xs font-extrabold text-slate-900 font-mono">
                        {formatRupiah(summary.totalBiayaBahan)}
                    </span>
                </div>

                <div className="px-2.5 py-1.5 rounded-xl bg-indigo-50/70 border border-indigo-200/70">
                    <span className="text-[9px] font-extrabold text-indigo-700 uppercase block leading-none mb-1">
                        POTONG KAS (EXP)
                    </span>
                    <span className="text-xs font-extrabold text-indigo-900 font-mono">
                        {formatRupiah(summary.totalPengeluaranKasBatch)}
                    </span>
                </div>

                <div className="px-2.5 py-1.5 rounded-xl bg-slate-100/90 border border-slate-200">
                    <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="text-[9px] font-extrabold text-slate-600 uppercase leading-none">
                            NILAI HPP BAHAN
                        </span>
                        <IconScale
                            size={11}
                            className={summary.isBalanced ? "text-emerald-600" : "text-amber-600"}
                        />
                    </div>
                    <span className="text-xs font-extrabold text-slate-900 font-mono">
                        {formatRupiah(summary.totalAlokasiHpp + summary.totalRejectLoss)}
                    </span>
                </div>

                <div className="px-2.5 py-1.5 rounded-xl bg-emerald-50/80 border border-emerald-200/80">
                    <span className="text-[9px] font-extrabold text-emerald-700 uppercase block leading-none mb-1">
                        HASIL BAGUS
                    </span>
                    <span className="text-xs font-extrabold text-emerald-900">
                        {summary.totalQtyGood} unit{" "}
                        <span className="text-[10px] font-semibold text-slate-500">
                            ({summary.totalQtyReject} reject)
                        </span>
                    </span>
                </div>

                <div className="col-span-2 sm:col-span-1 px-2.5 py-1.5 rounded-xl bg-emerald-100/70 border border-emerald-300/80 flex items-center justify-between sm:block">
                    <span className="text-[9px] font-extrabold text-emerald-800 uppercase block leading-none sm:mb-1">
                        HPP BAHAN / UNIT
                    </span>
                    <span className="text-xs font-extrabold text-emerald-950 font-mono">
                        {hppDisplay}
                    </span>
                </div>
            </div>

            {/* Balance & Action Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                {summary.totalBiayaBahan > 0 && summary.totalQtyKotor > 0 && (
                    <Badge
                        variant="outline"
                        className={`justify-center text-[10px] px-2.5 py-1 font-bold ${
                            summary.isBalanced
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}
                    >
                        {summary.isBalanced
                            ? "● Balance OK"
                            : `Selisih ${formatRupiah(summary.balanceDiff)}`}
                    </Badge>
                )}

                <div className="flex items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onSaveDraft}
                        disabled={isPending || !canSubmit}
                        className="flex-1 sm:flex-none h-9.5 px-4 border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                        {isPending ? (
                            <IconLoader2 size={15} className="animate-spin" />
                        ) : (
                            <IconDeviceFloppy size={15} className="text-slate-500" />
                        )}
                        <span>{isEdit ? "Update Draft" : "Simpan Draft"}</span>
                    </Button>

                    <Button
                        type="button"
                        onClick={onComplete}
                        disabled={isPending || !canSubmit}
                        className="flex-1 sm:flex-none h-9.5 px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-emerald-600/20"
                    >
                        {isPending ? (
                            <>
                                <IconLoader2 size={15} className="animate-spin" />
                                <span>Menyimpan...</span>
                            </>
                        ) : (
                            <>
                                <IconCheck size={15} />
                                <span>Simpan &amp; Selesai</span>
                            </>
                        )}
                    </Button>
                </div>
            </div>
        </div>
    );
}
