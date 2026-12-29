"use client";

import type { BalanceSheetItem } from "@/features/accounting/types";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { cn } from "@/lib/utils";
import { IconChevronDown } from "@tabler/icons-react";
import { Fragment } from "react";
import { BalanceSheetItemDetailTable } from "./balance-sheet-item-detail-table";
import { resolveItemValues } from "./balance-sheet-tree-utils";

interface BalanceSheetMobileListProps {
    items: BalanceSheetItem[];
    depth?: number;
    collapsedParents: Record<string, boolean>;
    expandedDetailRows: Record<string, boolean>;
    showDebitCredit: boolean;
    onToggleParent: (key: string) => void;
    onToggleDetailRow: (key: string) => void;
}

function getLeafIndentClass(depth: number): string {
    if (depth === 0) return "pl-3";
    if (depth === 1) return "pl-5";
    return "pl-7";
}

function getParentIndentClass(depth: number): string {
    if (depth === 0) return "pl-2.5";
    if (depth === 1) return "pl-4";
    return "pl-6";
}

export function BalanceSheetMobileList({
    items,
    depth = 0,
    collapsedParents,
    expandedDetailRows,
    showDebitCredit,
    onToggleParent,
    onToggleDetailRow,
}: BalanceSheetMobileListProps) {
    return (
        <>
            {items.map((item, idx) => {
                const itemKey = `${item.uid || item.kode || item.nama}-${depth}-${idx}`;
                const isParentExpanded = !collapsedParents[itemKey];
                const isDetailExpanded = !!expandedDetailRows[itemKey];

                const {
                    kids,
                    hasKids,
                    hasDetail,
                    isParent,
                    isLevel3,
                    subtotal,
                    displayAmount,
                    displayDebit,
                    displayCredit,
                    isZeroAccount,
                } = resolveItemValues(item, depth);

                const detailButton = hasDetail ? (
                    <button
                        type="button"
                        onClick={() => onToggleDetailRow(itemKey)}
                        className={cn(
                            "h-5 px-1.5 text-[10px] font-bold rounded-md inline-flex items-center gap-0.5 shrink-0 border transition-all cursor-pointer select-none neraca-detail-btn",
                            isDetailExpanded
                                ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                                : "bg-indigo-50/90 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 dark:text-indigo-300 border-indigo-200/70 dark:border-indigo-800/50"
                        )}
                    >
                        <span>{isDetailExpanded ? "Tutup" : `Detail (${item.detail!.length})`}</span>
                        <IconChevronDown
                            className={cn(
                                "w-2.5 h-2.5 transition-transform duration-200",
                                isDetailExpanded && "rotate-180"
                            )}
                        />
                    </button>
                ) : null;

                return (
                    <Fragment key={itemKey}>
                        {isParent ? (
                            <div
                                className={cn(
                                    "flex items-center justify-between gap-2 pr-3",
                                    depth === 0
                                        ? "bg-slate-50/90 dark:bg-slate-800/40"
                                        : "bg-slate-50/50 dark:bg-slate-800/20",
                                    getParentIndentClass(depth)
                                )}
                            >
                                <button
                                    type="button"
                                    onClick={() => hasKids && onToggleParent(itemKey)}
                                    disabled={!hasKids}
                                    className={cn(
                                        "flex items-center gap-1.5 min-h-[38px] py-2 min-w-0 flex-1 text-left",
                                        hasKids && "cursor-pointer active:bg-slate-100/80 dark:active:bg-slate-800/60"
                                    )}
                                >
                                    {hasKids && (
                                        <IconChevronDown
                                            className={cn(
                                                "w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200",
                                                !isParentExpanded && "-rotate-90"
                                            )}
                                        />
                                    )}
                                    <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                                        {item.nama}
                                    </span>
                                    {item.kode && (
                                        <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 shrink-0">
                                            {item.kode}
                                        </span>
                                    )}
                                    {hasKids && (
                                        <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 bg-slate-200/70 dark:bg-slate-700/60 px-1.5 py-0.2 rounded-full shrink-0">
                                            {kids!.length}
                                        </span>
                                    )}
                                </button>

                                <div className="flex items-center gap-2 shrink-0">
                                    {detailButton}
                                    {!isParentExpanded && (
                                        <span className="text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                                            {formatRupiah(subtotal.amount)}
                                        </span>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div
                                className={cn(
                                    "bg-white dark:bg-slate-900 py-2 pr-3",
                                    getLeafIndentClass(depth)
                                )}
                            >
                                {/* Line 1: Account Name + Net Balance */}
                                <div className="flex items-baseline justify-between gap-2.5">
                                    <span
                                        className={cn(
                                            "text-xs leading-snug line-clamp-2 min-w-0 flex-1",
                                            isZeroAccount
                                                ? "font-medium text-slate-500 dark:text-slate-400"
                                                : "font-semibold text-slate-800 dark:text-slate-100"
                                        )}
                                    >
                                        {item.nama}
                                    </span>
                                    {isLevel3 ? (
                                        <span
                                            className={cn(
                                                "text-xs font-mono tabular-nums shrink-0 whitespace-nowrap",
                                                isZeroAccount
                                                    ? "font-medium text-slate-400 dark:text-slate-500"
                                                    : displayAmount < 0
                                                      ? "font-bold text-rose-600 dark:text-rose-400"
                                                      : "font-bold text-slate-900 dark:text-slate-100"
                                            )}
                                        >
                                            {formatRupiah(displayAmount)}
                                        </span>
                                    ) : (
                                        <span className="text-xs font-mono text-slate-300 dark:text-slate-600 shrink-0">
                                            -
                                        </span>
                                    )}
                                </div>

                                {/* Line 2: CoA Code + Detail Trigger + Compact D/K */}
                                {(item.kode || hasDetail || (showDebitCredit && isLevel3)) && (
                                    <div className="mt-0.5 flex items-center justify-between gap-2 flex-wrap">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            {item.kode && (
                                                <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 shrink-0">
                                                    {item.kode}
                                                </span>
                                            )}
                                            {detailButton}
                                        </div>

                                        {showDebitCredit && isLevel3 && (
                                            displayDebit === 0 && displayCredit === 0 ? (
                                                <span className="text-[10px] font-mono text-slate-300 dark:text-slate-600 tabular-nums">
                                                    D 0 · K 0
                                                </span>
                                            ) : (
                                                <div className="flex items-center gap-2 flex-wrap justify-end text-[10px] font-mono tabular-nums">
                                                    <span className="text-emerald-600 dark:text-emerald-400">
                                                        D {formatRupiah(displayDebit)}
                                                    </span>
                                                    <span className="text-rose-600 dark:text-rose-400">
                                                        K {formatRupiah(displayCredit)}
                                                    </span>
                                                </div>
                                            )
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Category Detail Breakdown */}
                        {isDetailExpanded && hasDetail && (
                            <div className="px-2.5 pb-2 bg-white dark:bg-slate-900">
                                <BalanceSheetItemDetailTable
                                    detail={item.detail!}
                                    parentAmount={displayAmount}
                                    parentName={item.nama}
                                    showDebitCredit={showDebitCredit}
                                />
                            </div>
                        )}

                        {/* Recursive Children */}
                        {hasKids && isParentExpanded && (
                            <BalanceSheetMobileList
                                items={kids!}
                                depth={depth + 1}
                                collapsedParents={collapsedParents}
                                expandedDetailRows={expandedDetailRows}
                                showDebitCredit={showDebitCredit}
                                onToggleParent={onToggleParent}
                                onToggleDetailRow={onToggleDetailRow}
                            />
                        )}
                    </Fragment>
                );
            })}
        </>
    );
}
