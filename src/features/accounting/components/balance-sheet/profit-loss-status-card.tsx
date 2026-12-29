"use client";

import { useMemo } from "react";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { cn } from "@/lib/utils";
import {
    IconTrendingUp,
    IconTrendingDown,
    IconCoin,
    IconReceipt2,
} from "@tabler/icons-react";

interface ProfitLossStatusCardProps {
    totalRevenue: number;
    totalExpense: number;
    netIncome?: number;
    title?: string;
    description?: string;
}

export function ProfitLossStatusCard({
    totalRevenue,
    totalExpense,
    netIncome: customNetIncome,
    title,
    description,
}: ProfitLossStatusCardProps) {
    const netIncome = customNetIncome !== undefined ? customNetIncome : totalRevenue - totalExpense;
    const isProfit = netIncome >= 0;

    const profitMargin = useMemo(() => {
        if (totalRevenue <= 0) return 0;
        return (netIncome / totalRevenue) * 100;
    }, [netIncome, totalRevenue]);

    const formattedMargin = useMemo(() => {
        const absMargin = Math.abs(profitMargin);
        if (absMargin > 0 && absMargin < 0.1) return "< 0.1%";
        return `${absMargin.toFixed(absMargin % 1 === 0 ? 0 : 1)}%`;
    }, [profitMargin]);

    const displayTitle =
        title || (isProfit ? "Laba Bersih Operasional (Surplus)" : "Defisit Operasional (Rugi)");
    const displayDescription =
        description ||
        (isProfit
            ? "Pendapatan usaha melampaui seluruh beban operasional dan HPP."
            : "Beban usaha dan pengeluaran melebihi total pendapatan yang diperoleh.");

    return (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-2.5 sm:p-3 shadow-xs">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 lg:gap-3">
                {/* Left: Status Indicator & Info */}
                <div className="flex items-center justify-between lg:justify-start gap-2 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                        <div
                            className={cn(
                                "w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 shadow-xs",
                                isProfit
                                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                                    : "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400"
                            )}
                        >
                            {isProfit ? (
                                <IconTrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            ) : (
                                <IconTrendingDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-pulse" />
                            )}
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-extrabold text-xs text-slate-800 dark:text-slate-100 truncate">
                                    {displayTitle}
                                </span>
                                <span
                                    className={cn(
                                        "hidden lg:inline-flex text-[9px] px-1.5 py-0.2 rounded-md font-extrabold uppercase tracking-wider border shrink-0",
                                        isProfit
                                            ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/40"
                                            : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/40"
                                    )}
                                >
                                    {isProfit ? `Laba: ${formatRupiah(netIncome)}` : `Rugi: ${formatRupiah(Math.abs(netIncome))}`}
                                </span>
                                {totalRevenue > 0 && (
                                    <span className="hidden lg:inline-flex text-[9px] px-1.5 py-0.2 rounded-md font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 shrink-0">
                                        Margin: {isProfit ? "+" : "-"}{formattedMargin}
                                    </span>
                                )}
                            </div>
                            <p className="hidden sm:block text-slate-400 dark:text-slate-500 text-[11px] leading-tight mt-0.5 truncate">
                                {displayDescription}
                            </p>
                        </div>
                    </div>

                    {/* Mobile Margin Badge pinned right */}
                    {totalRevenue > 0 && (
                        <span className="lg:hidden text-[9px] px-1.5 py-0.5 rounded-md font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0 whitespace-nowrap">
                            Margin {isProfit ? "+" : "-"}{formattedMargin}
                        </span>
                    )}
                </div>

                {/* Right: Metrics Comparison */}
                <div className="bg-slate-50/80 dark:bg-slate-950/50 rounded-lg p-2 border border-slate-100 dark:border-slate-800/80 space-y-1.5 lg:space-y-0 lg:bg-transparent lg:p-0 lg:border-0 lg:flex lg:items-center lg:gap-4 shrink-0">
                    <div className="grid grid-cols-2 gap-2 lg:flex lg:items-center lg:gap-4">
                        {/* Total Pendapatan */}
                        <div className="min-w-0 text-left lg:text-right">
                            <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1 leading-none mb-1 justify-start lg:justify-end truncate">
                                <IconCoin className="w-3 h-3 text-emerald-500 shrink-0" />
                                <span className="truncate">Pendapatan</span>
                            </span>
                            <span className="text-xs sm:text-sm font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums leading-tight block truncate">
                                {formatRupiah(totalRevenue)}
                            </span>
                        </div>

                        <div className="hidden lg:block w-px h-5 bg-slate-200 dark:bg-slate-800 shrink-0" />

                        {/* Total Beban */}
                        <div className="min-w-0 text-right border-l border-slate-200/70 dark:border-slate-800 pl-2 lg:border-l-0 lg:pl-0">
                            <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1 leading-none mb-1 justify-end truncate">
                                <IconReceipt2 className="w-3 h-3 text-amber-500 shrink-0" />
                                <span className="truncate">Beban & HPP</span>
                            </span>
                            <span className="text-xs sm:text-sm font-black text-amber-600 dark:text-amber-400 font-mono tabular-nums leading-tight block truncate">
                                {formatRupiah(totalExpense)}
                            </span>
                        </div>
                    </div>

                    <div className="hidden lg:block w-px h-5 bg-slate-200 dark:bg-slate-800 shrink-0" />

                    {/* Laba Bersih — summary row on mobile, 3rd metric on desktop */}
                    <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/70 dark:border-slate-800 lg:block lg:pt-0 lg:border-t-0 lg:text-right">
                        <span className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block leading-none lg:mb-1">
                            Laba Bersih
                        </span>
                        <span
                            className={cn(
                                "text-xs sm:text-sm font-black font-mono tabular-nums leading-tight",
                                isProfit
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-rose-600 dark:text-rose-400"
                            )}
                        >
                            {formatRupiah(netIncome)}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}
