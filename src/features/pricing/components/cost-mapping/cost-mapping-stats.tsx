"use client";

import { formatRupiah } from "@/hooks/use-format-rupiah";
import type { CostMappingSummary } from "../../types";

interface CostMappingStatsProps {
    summary: CostMappingSummary;
    lookbackDays: number;
}

export function CostMappingStats({ summary, lookbackDays }: CostMappingStatsProps) {
    const progress = Math.min(100, Math.max(0, summary.progress_percent));

    return (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-2xs flex flex-col justify-between gap-1.5">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        Kelengkapan
                    </span>
                    <span className="text-xs font-extrabold font-mono text-emerald-700">
                        {summary.assigned_count}/{summary.total_categories} ({progress.toFixed(0)}%)
                    </span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                        style={{ width: `${progress}%` }}
                    />
                </div>
            </div>

            <div className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-2xs">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
                    Total Kategori
                </span>
                <span className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 block">
                    {summary.total_categories} Kategori
                </span>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/70 shadow-2xs">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 block">
                    Masuk Harga ({lookbackDays}h)
                </span>
                <span className="text-sm sm:text-base font-extrabold font-mono text-emerald-900 mt-0.5 block tabular-nums">
                    {formatRupiah(summary.assigned_window_total)}
                </span>
            </div>

            <div className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-2xs">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
                    Dikecualikan ({summary.unassigned_count})
                </span>
                <span className="text-sm sm:text-base font-extrabold font-mono text-slate-700 mt-0.5 block tabular-nums">
                    {formatRupiah(summary.unassigned_window_total)}
                </span>
            </div>
        </div>
    );
}
