"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/constants/routes";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { cn } from "@/lib/utils";
import { IconAlertCircle, IconArrowRight, IconCircleCheck, IconScale } from "@tabler/icons-react";

interface BalanceSheetStatusCardProps {
    isBalanced: boolean;
    totalAssets: number;
    totalLiabilitiesAndEquity: number;
    difference: number;
    leftLabel?: string;
    rightLabel?: string;
    leftLegend?: string;
    rightLegend?: string;
    hideUnbalancedButton?: boolean;
    title?: string;
    description?: string;
}

export function BalanceSheetStatusCard({
    isBalanced,
    totalAssets,
    totalLiabilitiesAndEquity,
    difference,
    leftLabel,
    rightLabel,
    hideUnbalancedButton = false,
    title,
    description,
}: BalanceSheetStatusCardProps) {
    const displayTitle =
        title || (isBalanced ? "Neraca Seimbang (Balanced)" : "Neraca Belum Seimbang");
    const displayDescription =
        description ||
        (isBalanced
            ? "Total nilai Aset telah seimbang dengan Liabilitas dan Ekuitas."
            : "Terdapat selisih antara nilai Aset dan Liabilitas + Ekuitas.");

    return (
        <div
            id="neraca-status-card"
            className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-2.5 sm:p-3 shadow-xs"
        >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 lg:gap-3">
                {/* Left: Status Indicator & Short Natural Copy */}
                <div className="flex items-center justify-between lg:justify-start gap-2 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                        <div
                            className={cn(
                                "w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 shadow-xs",
                                isBalanced
                                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                                    : "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400"
                            )}
                        >
                            {isBalanced ? (
                                <IconCircleCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            ) : (
                                <IconAlertCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-pulse" />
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
                                        isBalanced
                                            ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/40"
                                            : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/40"
                                    )}
                                >
                                    {isBalanced ? "Sinkron" : `Selisih: ${formatRupiah(difference)}`}
                                </span>
                            </div>
                            <p className="hidden sm:block text-slate-400 dark:text-slate-500 text-[11px] leading-tight mt-0.5 truncate">
                                {displayDescription}
                            </p>
                        </div>
                    </div>

                    {/* Mobile Status Badge pinned right */}
                    <span
                        className={cn(
                            "lg:hidden text-[9px] px-1.5 py-0.5 rounded-md font-extrabold uppercase tracking-wider border shrink-0 whitespace-nowrap",
                            isBalanced
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/40"
                                : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/40"
                        )}
                    >
                        {isBalanced ? "Sinkron" : `Selisih: ${formatRupiah(difference)}`}
                    </span>
                </div>

                {/* Right: Compact Metrics Comparison */}
                <div className="flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-4 shrink-0">
                    <div className="grid grid-cols-2 gap-2 bg-slate-50/80 dark:bg-slate-950/50 rounded-lg p-2 border border-slate-100 dark:border-slate-800/80 lg:flex lg:items-center lg:gap-4 lg:bg-transparent lg:p-0 lg:border-0">
                        <div className="min-w-0 text-left lg:text-right">
                            <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block leading-none mb-1 truncate">
                                {leftLabel || "Total Aset (A)"}
                            </span>
                            <span className="text-xs sm:text-sm font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums leading-tight block truncate">
                                {formatRupiah(totalAssets)}
                            </span>
                        </div>

                        <div className="hidden lg:block w-px h-5 bg-slate-200 dark:bg-slate-800 shrink-0" />

                        <div className="min-w-0 text-right border-l border-slate-200/70 dark:border-slate-800 pl-2 lg:border-l-0 lg:pl-0">
                            <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block leading-none mb-1 truncate">
                                {rightLabel || "Liabilitas + Ekuitas"}
                            </span>
                            <span
                                className={cn(
                                    "text-xs sm:text-sm font-black font-mono tabular-nums leading-tight block truncate",
                                    isBalanced
                                        ? "text-indigo-600 dark:text-indigo-400"
                                        : "text-rose-600 dark:text-rose-400"
                                )}
                            >
                                {formatRupiah(totalLiabilitiesAndEquity)}
                            </span>
                        </div>
                    </div>

                    {!isBalanced && !hideUnbalancedButton && (
                        <Link href={ROUTES.ADMIN_ACCOUNTING_UNBALANCED} className="w-full lg:w-auto">
                            <Button
                                size="sm"
                                className="w-full lg:w-auto bg-amber-600 hover:bg-amber-700 text-white text-[11px] lg:text-[10px] font-bold rounded-lg h-8 lg:h-7 px-2.5 shadow-xs inline-flex items-center justify-center gap-1 cursor-pointer"
                            >
                                <IconScale className="w-3.5 h-3.5 lg:w-3 lg:h-3" />
                                <span>Perbaiki</span>
                                <IconArrowRight className="w-3 h-3 lg:w-2.5 lg:h-2.5" />
                            </Button>
                        </Link>
                    )}
                </div>
            </div>
        </div>
    );
}
