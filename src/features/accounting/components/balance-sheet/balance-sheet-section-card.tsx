"use client";

import { Card, CardContent } from "@/components/ui/card";
import type { BalanceSheetItem, ChartOfAccount } from "@/features/accounting/types";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { cn } from "@/lib/utils";
import { useMemo, useState } from "react";
import { BalanceSheetDesktopTable } from "./balance-sheet-desktop-table";
import { BalanceSheetMobileList } from "./balance-sheet-mobile-list";
import {
    countAllAccounts,
    formatLedgerAmount,
    getAllLeafItems,
    getCoaLevel,
    isLevel3Account,
} from "./balance-sheet-tree-utils";

export { getCoaLevel, isLevel3Account };

interface BalanceSheetSectionCardProps {
    title: string;
    description?: string;
    items?: BalanceSheetItem[];
    total: number;
    accentColor: "emerald" | "amber" | "indigo";
    totalLabel: string;
    icon: React.ReactNode;
    showDebitCredit?: boolean;
    isEditing?: boolean;
    compact?: boolean;
    sectionKey?: "assets" | "liabilities" | "equity" | "revenue" | "expense";
    coaList?: ChartOfAccount[];
}

const BORDER_COLORS: Record<BalanceSheetSectionCardProps["accentColor"], string> = {
    emerald: "border-t-emerald-500",
    amber: "border-t-amber-500",
    indigo: "border-t-indigo-500",
};

const TOTAL_BG_COLORS: Record<BalanceSheetSectionCardProps["accentColor"], string> = {
    emerald:
        "bg-emerald-50/70 dark:bg-emerald-950/25 text-emerald-800 dark:text-emerald-300 border-emerald-100 dark:border-emerald-900/40",
    amber:
        "bg-amber-50/70 dark:bg-amber-950/25 text-amber-800 dark:text-amber-300 border-amber-100 dark:border-amber-900/40",
    indigo:
        "bg-indigo-50/70 dark:bg-indigo-950/25 text-indigo-800 dark:text-indigo-300 border-indigo-100 dark:border-indigo-900/40",
};

export function BalanceSheetSectionCard({
    title,
    items = [],
    total,
    accentColor,
    totalLabel,
    icon,
    showDebitCredit = true,
    sectionKey,
}: BalanceSheetSectionCardProps) {
    // Collapsed state for parent items (default is expanded / open)
    const [collapsedParents, setCollapsedParents] = useState<Record<string, boolean>>({});
    // Expanded state for detail table rows (default is closed)
    const [expandedDetailRows, setExpandedDetailRows] = useState<Record<string, boolean>>({});

    const toggleParent = (key: string) => {
        setCollapsedParents((prev) => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    const toggleDetailRow = (key: string) => {
        setExpandedDetailRows((prev) => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    const allLeaves = useMemo(() => getAllLeafItems(items), [items]);
    const totalDebit = useMemo(
        () => allLeaves.reduce((sum, item) => sum + (item.debit || 0), 0),
        [allLeaves]
    );
    const totalCredit = useMemo(
        () => allLeaves.reduce((sum, item) => sum + (item.credit || 0), 0),
        [allLeaves]
    );
    const totalAccounts = useMemo(() => countAllAccounts(items), [items]);

    // If there are no items, do not render
    if (items.length === 0) {
        return null;
    }

    return (
        <Card
            className={cn(
                "bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden border-t-2",
                BORDER_COLORS[accentColor]
            )}
        >
            {/* Compact Card Header — always displays section total */}
            <div
                className="px-3 py-2 sm:px-3.5 sm:py-1.5 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-950/30"
                id={sectionKey ? `neraca-section-header-${sectionKey}` : undefined}
            >
                <div className="flex items-center gap-1.5 min-w-0">
                    <span className="shrink-0">{icon}</span>
                    <span className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider truncate">
                        {title}
                    </span>
                    <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 bg-slate-200/60 dark:bg-slate-800 px-1.5 py-0.2 rounded-full shrink-0">
                        {totalAccounts} akun
                    </span>
                </div>
                <span className="font-mono text-xs font-extrabold text-slate-800 dark:text-slate-100 tabular-nums shrink-0 whitespace-nowrap">
                    {formatRupiah(total)}
                </span>
            </div>

            <CardContent className="p-0">
                {/* MOBILE FLAT LEDGER LAYOUT */}
                <div className="block md:hidden">
                    <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        <BalanceSheetMobileList
                            items={items}
                            collapsedParents={collapsedParents}
                            expandedDetailRows={expandedDetailRows}
                            showDebitCredit={showDebitCredit}
                            onToggleParent={toggleParent}
                            onToggleDetailRow={toggleDetailRow}
                        />
                    </div>

                    {/* Edge-to-edge Mobile Total Footer */}
                    <div
                        className={cn(
                            "px-3 py-2 border-t flex items-center justify-between gap-2 select-none",
                            TOTAL_BG_COLORS[accentColor]
                        )}
                    >
                        <div className="min-w-0">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider block leading-tight">
                                {totalLabel}
                            </span>
                            {showDebitCredit && (
                                <span className="text-[9px] font-mono tabular-nums opacity-85 flex items-center gap-1.5 mt-0.5 flex-wrap">
                                    <span className="text-emerald-700 dark:text-emerald-400">
                                        D: {formatLedgerAmount(totalDebit)}
                                    </span>
                                    <span className="opacity-40">·</span>
                                    <span className="text-rose-700 dark:text-rose-400">
                                        K: {formatLedgerAmount(totalCredit)}
                                    </span>
                                </span>
                            )}
                        </div>
                        <span className="text-xs font-mono font-black tabular-nums shrink-0 whitespace-nowrap">
                            {formatRupiah(total)}
                        </span>
                    </div>
                </div>

                {/* DESKTOP TABLE LAYOUT */}
                <BalanceSheetDesktopTable
                    items={items}
                    total={total}
                    totalDebit={totalDebit}
                    totalCredit={totalCredit}
                    totalLabel={totalLabel}
                    totalRowClassName={TOTAL_BG_COLORS[accentColor]}
                    collapsedParents={collapsedParents}
                    expandedDetailRows={expandedDetailRows}
                    showDebitCredit={showDebitCredit}
                    onToggleParent={toggleParent}
                    onToggleDetailRow={toggleDetailRow}
                />
            </CardContent>
        </Card>
    );
}
