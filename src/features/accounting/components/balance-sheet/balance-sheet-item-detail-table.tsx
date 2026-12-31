"use client";

import type { BalanceSheetDetailCategory } from "@/features/accounting/types";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { IconListDetails, IconSearch } from "@tabler/icons-react";
import { useMemo, useState } from "react";

interface BalanceSheetItemDetailTableProps {
    detail: BalanceSheetDetailCategory[];
    parentAmount: number;
    parentName: string;
    showDebitCredit?: boolean;
}

function formatPortion(amount: number, parentAmount: number): string {
    if (!parentAmount) return "0%";
    const absParent = Math.abs(parentAmount);
    const portion = Math.min(100, Math.max(0, (Math.abs(amount) / absParent) * 100));
    if (portion > 0 && portion < 0.1) return "< 0.1%";
    return `${portion.toFixed(portion % 1 === 0 ? 0 : 1)}%`;
}

export function BalanceSheetItemDetailTable({
    detail,
    parentAmount,
    parentName,
    showDebitCredit = false,
}: BalanceSheetItemDetailTableProps) {
    const [search, setSearch] = useState("");

    const filteredDetail = useMemo(() => {
        if (!search.trim()) return detail;
        const q = search.toLowerCase();
        return detail.filter((d) => (d.kategori || "").toLowerCase().includes(q));
    }, [detail, search]);

    const detailTotalAmount = useMemo(
        () => detail.reduce((sum, d) => sum + (d.amount || 0), 0),
        [detail]
    );

    const detailTotalDebit = useMemo(
        () => detail.reduce((sum, d) => sum + (d.debit || 0), 0),
        [detail]
    );

    const detailTotalCredit = useMemo(
        () => detail.reduce((sum, d) => sum + (d.credit || 0), 0),
        [detail]
    );

    return (
        <div className="bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 rounded-lg p-2 space-y-1.5">
            {/* Header info & Search bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pb-1.5 border-b border-slate-200/60 dark:border-slate-800">
                <div className="flex items-center gap-1.5 min-w-0">
                    <div className="p-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 shrink-0">
                        <IconListDetails className="w-3 h-3" />
                    </div>
                    <div className="min-w-0">
                        <h5 className="text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate">
                            Rincian: {parentName}
                        </h5>
                        <span className="text-[9px] font-medium text-slate-400 dark:text-slate-500 block">
                            {detail.length} kategori
                        </span>
                    </div>
                </div>

                {detail.length > 4 && (
                    <div className="relative w-full sm:w-40">
                        <IconSearch className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Cari kategori..."
                            className="w-full h-7 sm:h-6 text-[11px] sm:text-[10px] pl-6 pr-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 placeholder:text-slate-400 text-slate-700 dark:text-slate-200"
                        />
                    </div>
                )}
            </div>

            {/* Mobile: Flat divided list */}
            <div className="block md:hidden rounded-md border border-slate-200/60 dark:border-slate-800/80 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
                    {filteredDetail.length === 0 ? (
                        <p className="py-2.5 text-center text-slate-400 dark:text-slate-500 italic text-[11px]">
                            Tidak ada kategori.
                        </p>
                    ) : (
                        filteredDetail.map((d, dIdx) => (
                            <div
                                key={`${d.kategori}-${dIdx}`}
                                className="px-2.5 py-1.5"
                            >
                                <div className="flex items-baseline justify-between gap-2">
                                    <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 min-w-0 flex-1 truncate">
                                        {d.kategori || "Tanpa Kategori"}
                                    </span>
                                    <span className="text-[11px] font-mono font-bold text-slate-800 dark:text-slate-100 tabular-nums shrink-0">
                                        {formatRupiah(d.amount)}
                                    </span>
                                </div>
                                <div className="mt-0.5 flex items-center justify-between gap-2 text-[9px] font-mono">
                                    {showDebitCredit ? (
                                        <div className="flex items-center gap-2 tabular-nums">
                                            <span className="text-emerald-600 dark:text-emerald-400">
                                                D {d.debit ? formatRupiah(d.debit) : "0"}
                                            </span>
                                            <span className="text-rose-600 dark:text-rose-400">
                                                K {d.credit ? formatRupiah(d.credit) : "0"}
                                            </span>
                                        </div>
                                    ) : (
                                        <span />
                                    )}
                                    <span className="font-semibold text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                                        {formatPortion(d.amount, parentAmount)}
                                    </span>
                                </div>
                            </div>
                        ))
                    )}
                </div>
                <div className="flex items-center justify-between px-2.5 py-1.5 bg-slate-100/80 dark:bg-slate-800/70 border-t border-slate-200/60 dark:border-slate-700/60">
                    <span className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        Total ({detail.length})
                    </span>
                    <span className="text-[11px] font-mono font-extrabold text-slate-800 dark:text-slate-100 tabular-nums">
                        {formatRupiah(detailTotalAmount)}
                    </span>
                </div>
            </div>

            {/* Desktop: Table */}
            <div className="hidden md:block max-h-48 overflow-y-auto rounded-lg border border-slate-200/60 dark:border-slate-800/60 bg-white dark:bg-slate-900 shadow-xs">
                <table className="w-full text-left text-[10px] border-collapse">
                    <thead className="sticky top-0 bg-slate-100/90 dark:bg-slate-900/90 backdrop-blur-xs text-[8px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 select-none z-10">
                        <tr>
                            <th className="py-1 px-2.5">Kategori</th>
                            {showDebitCredit && (
                                <>
                                    <th className="py-1 px-2.5 text-right">Debit</th>
                                    <th className="py-1 px-2.5 text-right">Kredit</th>
                                </>
                            )}
                            <th className="py-1 px-2.5 text-right">Saldo Bersih</th>
                            <th className="py-1 px-2.5 text-right w-14">Porsi</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 font-medium">
                        {filteredDetail.length === 0 ? (
                            <tr>
                                <td
                                    colSpan={showDebitCredit ? 5 : 3}
                                    className="py-2 text-center text-slate-400 dark:text-slate-500 italic text-[10px]"
                                >
                                    Tidak ada kategori.
                                </td>
                            </tr>
                        ) : (
                            filteredDetail.map((d, dIdx) => (
                                <tr
                                    key={`${d.kategori}-${dIdx}`}
                                    className="hover:bg-slate-50/80 dark:hover:bg-slate-850/40 transition-colors"
                                >
                                    <td className="py-1 px-2.5 text-slate-700 dark:text-slate-200 font-semibold">
                                        {d.kategori || "Tanpa Kategori"}
                                    </td>
                                    {showDebitCredit && (
                                        <>
                                            <td className="py-1 px-2.5 text-right text-emerald-600 dark:text-emerald-400 tabular-nums text-[9px]">
                                                {d.debit ? formatRupiah(d.debit) : "Rp 0"}
                                            </td>
                                            <td className="py-1 px-2.5 text-right text-rose-600 dark:text-rose-400 tabular-nums text-[9px]">
                                                {d.credit ? formatRupiah(d.credit) : "Rp 0"}
                                            </td>
                                        </>
                                    )}
                                    <td className="py-1 px-2.5 text-right font-bold text-slate-800 dark:text-slate-100 tabular-nums text-[10px]">
                                        {formatRupiah(d.amount)}
                                    </td>
                                    <td className="py-1 px-2.5 text-right tabular-nums">
                                        <span className="text-[9px] font-bold text-slate-500 dark:text-slate-400">
                                            {formatPortion(d.amount, parentAmount)}
                                        </span>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                    <tfoot className="bg-slate-50 dark:bg-slate-900 font-bold border-t border-slate-200 dark:border-slate-800 sticky bottom-0 z-10 text-[9px]">
                        <tr>
                            <td className="py-1 px-2.5 uppercase text-slate-500 dark:text-slate-400">
                                Total ({detail.length})
                            </td>
                            {showDebitCredit && (
                                <>
                                    <td className="py-1 px-2.5 text-right text-emerald-600 dark:text-emerald-400 tabular-nums">
                                        {formatRupiah(detailTotalDebit)}
                                    </td>
                                    <td className="py-1 px-2.5 text-right text-rose-600 dark:text-rose-400 tabular-nums">
                                        {formatRupiah(detailTotalCredit)}
                                    </td>
                                </>
                            )}
                            <td className="py-1 px-2.5 text-right text-slate-800 dark:text-slate-100 tabular-nums font-bold">
                                {formatRupiah(detailTotalAmount)}
                            </td>
                            <td className="py-1 px-2.5 text-right text-slate-400">
                                100%
                            </td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </div>
    );
}
