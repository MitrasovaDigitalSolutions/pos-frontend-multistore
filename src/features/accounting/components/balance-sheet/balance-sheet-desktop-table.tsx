"use client";

import { Button } from "@/components/ui/button";
import type { BalanceSheetItem } from "@/features/accounting/types";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { cn } from "@/lib/utils";
import { IconChevronDown } from "@tabler/icons-react";
import { Fragment } from "react";
import { BalanceSheetItemDetailTable } from "./balance-sheet-item-detail-table";
import { formatLedgerAmount, resolveItemValues } from "./balance-sheet-tree-utils";

interface BalanceSheetDesktopTableProps {
    items: BalanceSheetItem[];
    total: number;
    totalDebit: number;
    totalCredit: number;
    totalLabel: string;
    totalRowClassName: string;
    collapsedParents: Record<string, boolean>;
    expandedDetailRows: Record<string, boolean>;
    showDebitCredit: boolean;
    onToggleParent: (key: string) => void;
    onToggleDetailRow: (key: string) => void;
}

export function BalanceSheetDesktopTable({
    items,
    total,
    totalDebit,
    totalCredit,
    totalLabel,
    totalRowClassName,
    collapsedParents,
    expandedDetailRows,
    showDebitCredit,
    onToggleParent,
    onToggleDetailRow,
}: BalanceSheetDesktopTableProps) {
    const renderRows = (itemList: BalanceSheetItem[], depth = 0): React.ReactNode => {
        return itemList.map((item, idx) => {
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

            return (
                <Fragment key={itemKey}>
                    <tr
                        className={cn(
                            "hover:bg-slate-50/70 dark:hover:bg-slate-950/30 transition-colors",
                            isParent && depth === 0 && "bg-slate-50/40 dark:bg-slate-950/20",
                            isParent && depth > 0 && "bg-slate-50/20 dark:bg-slate-950/10"
                        )}
                    >
                        <td className="py-1.5 px-3 sm:px-3.5 text-left">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                    {/* 1. Tombol Expand di paling kiri */}
                                    <div className="w-4 h-4 flex items-center justify-center shrink-0">
                                        {hasKids && (
                                            <button
                                                type="button"
                                                onClick={() => onToggleParent(itemKey)}
                                                className="p-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                                                title={isParentExpanded ? "Ciutkan sub-akun" : "Bentangkan sub-akun"}
                                            >
                                                <IconChevronDown
                                                    className={cn(
                                                        "w-3.5 h-3.5 transition-transform duration-200",
                                                        !isParentExpanded && "-rotate-90"
                                                    )}
                                                />
                                            </button>
                                        )}
                                    </div>

                                    {/* 2. KODE COA: Selalu sejajar di kiri */}
                                    <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400 shrink-0 w-13 sm:w-14">
                                        {item.kode ?? "-"}
                                    </span>

                                    {/* 3. NAMA COA: Dekat dengan kode, anak tetap menjorok */}
                                    <div
                                        className="flex items-center gap-1 min-w-0 flex-1"
                                        style={{ paddingLeft: `${depth === 0 ? 0 : 14 + (depth - 1) * 14}px` }}
                                    >
                                        <span
                                            className={cn(
                                                "truncate",
                                                isParent
                                                    ? "font-extrabold text-slate-900 dark:text-slate-100 text-[11.5px]"
                                                    : isZeroAccount
                                                      ? "font-medium text-slate-400 dark:text-slate-500 text-xs"
                                                      : "font-medium text-slate-700 dark:text-slate-200 text-xs"
                                            )}
                                        >
                                            {item.nama}
                                        </span>
                                        {hasKids && (
                                            <span className="text-[8px] font-bold text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800/60 px-1 py-0.2 rounded shrink-0">
                                                {kids!.length} sub
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {hasDetail && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => onToggleDetailRow(itemKey)}
                                        className={cn(
                                            "h-4.5 px-1.5 text-[9px] font-bold rounded-md flex items-center gap-0.5 shrink-0 border transition-all cursor-pointer select-none neraca-detail-btn",
                                            isDetailExpanded
                                                ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                                                : "bg-indigo-50/80 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 dark:text-indigo-300 border-indigo-200/60 dark:border-indigo-800/40"
                                        )}
                                    >
                                        <span>
                                            {isDetailExpanded ? "Tutup" : `Detail (${item.detail!.length})`}
                                        </span>
                                        <IconChevronDown
                                            className={cn(
                                                "w-2.5 h-2.5 transition-transform duration-200",
                                                isDetailExpanded && "rotate-180"
                                            )}
                                        />
                                    </Button>
                                )}
                            </div>
                        </td>

                        {showDebitCredit && (
                            <>
                                <td
                                    className={cn(
                                        "py-1.5 px-3 text-right text-xs tabular-nums",
                                        isParent
                                            ? "font-bold text-emerald-700 dark:text-emerald-300"
                                            : isZeroAccount
                                              ? "font-normal text-slate-300 dark:text-slate-600"
                                              : "font-semibold text-emerald-600 dark:text-emerald-400"
                                    )}
                                >
                                    {isLevel3 ? (
                                        formatLedgerAmount(displayDebit)
                                    ) : (
                                        <span className="text-slate-300 dark:text-slate-600 font-normal">-</span>
                                    )}
                                </td>
                                <td
                                    className={cn(
                                        "py-1.5 px-3 text-right text-xs tabular-nums",
                                        isParent
                                            ? "font-bold text-rose-700 dark:text-rose-300"
                                            : isZeroAccount
                                              ? "font-normal text-slate-300 dark:text-slate-600"
                                              : "font-semibold text-rose-600 dark:text-rose-400"
                                    )}
                                >
                                    {isLevel3 ? (
                                        formatLedgerAmount(displayCredit)
                                    ) : (
                                        <span className="text-slate-300 dark:text-slate-600 font-normal">-</span>
                                    )}
                                </td>
                            </>
                        )}

                        <td
                            className={cn(
                                "py-1.5 px-3 sm:px-3.5 text-right text-xs tabular-nums",
                                isParent
                                    ? "font-extrabold text-slate-900 dark:text-white"
                                    : isZeroAccount
                                      ? "font-medium text-slate-400 dark:text-slate-500"
                                      : displayAmount < 0
                                        ? "font-bold text-rose-600 dark:text-rose-400"
                                        : "font-bold text-slate-800 dark:text-slate-100"
                            )}
                        >
                            {isLevel3 ? (
                                formatRupiah(displayAmount)
                            ) : isParent && !isParentExpanded ? (
                                <span className="font-mono font-bold text-slate-500 dark:text-slate-400">
                                    {formatRupiah(subtotal.amount)}
                                </span>
                            ) : (
                                <span className="text-slate-300 dark:text-slate-600 font-normal">-</span>
                            )}
                        </td>
                    </tr>

                    {/* Category Detail Breakdown */}
                    {isDetailExpanded && hasDetail && (
                        <tr className="bg-transparent">
                            <td colSpan={showDebitCredit ? 4 : 2} className="p-1 sm:px-3 sm:py-1">
                                <BalanceSheetItemDetailTable
                                    detail={item.detail!}
                                    parentAmount={displayAmount}
                                    parentName={item.nama}
                                    showDebitCredit={showDebitCredit}
                                />
                            </td>
                        </tr>
                    )}

                    {/* Recursive Children Rows */}
                    {hasKids && isParentExpanded && renderRows(kids!, depth + 1)}
                </Fragment>
            );
        });
    };

    return (
        <div className="hidden md:block overflow-x-auto w-full">
            <table className="w-full text-left border-collapse">
                <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800/80 text-[8px] font-bold uppercase tracking-wider text-slate-400 select-none bg-slate-50/30 dark:bg-slate-950/20">
                        <th className="py-1.5 px-3 sm:px-3.5 text-left">
                            <div className="flex items-center gap-1.5">
                                <span className="w-4 shrink-0" />
                                <span className="w-13 sm:w-14 shrink-0 font-mono">Kode</span>
                                <span>Nama Akun</span>
                            </div>
                        </th>
                        {showDebitCredit && (
                            <>
                                <th className="py-1.5 px-3 text-right w-[110px]">Debit</th>
                                <th className="py-1.5 px-3 text-right w-[110px]">Kredit</th>
                            </>
                        )}
                        <th className="py-1.5 px-3 sm:px-3.5 text-right w-[130px]">Saldo Bersih</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100/60 dark:divide-slate-800/40">
                    {renderRows(items)}
                </tbody>
                <tfoot>
                    <tr className={cn("border-t font-extrabold text-xs select-none", totalRowClassName)}>
                        <td className="py-1.5 px-3 sm:px-3.5 text-left text-[8px] font-extrabold uppercase tracking-wider">
                            {totalLabel}
                        </td>
                        {showDebitCredit && (
                            <>
                                <td className="py-1.5 px-3 text-right text-xs font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                    {formatLedgerAmount(totalDebit)}
                                </td>
                                <td className="py-1.5 px-3 text-right text-xs font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                                    {formatLedgerAmount(totalCredit)}
                                </td>
                            </>
                        )}
                        <td className="py-1.5 px-3 sm:px-3.5 text-right text-xs font-extrabold text-slate-800 dark:text-slate-100 tabular-nums">
                            {formatRupiah(total)}
                        </td>
                    </tr>
                </tfoot>
            </table>
        </div>
    );
}
