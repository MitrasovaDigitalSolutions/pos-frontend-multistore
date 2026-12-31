"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { BalanceSheetDetailCategory, ChartOfAccount } from "@/features/accounting/types";
import type { ManualJournal, ManualJournalLine } from "@/features/accounting/types/manual-journal";
import { cn } from "@/lib/utils";
import {
    IconArrowLeft,
    IconBook,
    IconCoin,
    IconEdit,
    IconTrendingUp,
    IconWallet,
} from "@tabler/icons-react";

import { useCoaMappings } from "@/features/accounting/api/coa-mapping-api";

import { BalanceSheetJournalInfo } from "./balance-sheet-journal-info";
import { BalanceSheetSectionCard } from "./balance-sheet-section-card";
import { BalanceSheetStatusCard } from "./balance-sheet-status-card";

interface BalanceSheetDetailItem {
    uid: string;
    kode: string | null;
    nama: string;
    debit: number;
    credit: number;
    amount: number;
    detail?: BalanceSheetDetailCategory[];
    isShuLalu?: boolean;
}

interface BalanceSheetDetailProps {
    journal: ManualJournal;
    flatAccounts: ChartOfAccount[];
    canManageJournals?: boolean;
}

export function BalanceSheetDetail({
    journal,
    flatAccounts,
    canManageJournals = true,
}: BalanceSheetDetailProps) {
    const router = useRouter();
    const [showDebitCredit, setShowDebitCredit] = useState<boolean>(true);

    const { data: coaMappings } = useCoaMappings();
    const shuPriorYearsMapping = useMemo(() => {
        return coaMappings?.find(
            (m) => m.transaction_type === "equity" && m.slot === "shu_prior_years"
        );
    }, [coaMappings]);

    const sectionsData = useMemo(() => {
        const assets: BalanceSheetDetailItem[] = [];
        const liabilities: BalanceSheetDetailItem[] = [];
        const equity: BalanceSheetDetailItem[] = [];
        const revenue: BalanceSheetDetailItem[] = [];
        const expense: BalanceSheetDetailItem[] = [];

        (journal.lines || []).forEach((line: ManualJournalLine) => {
            const matchedCoa = flatAccounts.find(
                (coa) => coa.uid === line.chart_of_account_uid || coa.kode === line.account?.kode
            );
            if (!matchedCoa) return;

            const tipe = matchedCoa.tipe;
            const debitVal = Number(line.debit) || 0;
            const creditVal = Number(line.credit) || 0;

            let amount = 0;
            if (tipe === "asset" || tipe === "expense") {
                amount = debitVal - creditVal;
            } else {
                amount = creditVal - debitVal;
            }

            const item: BalanceSheetDetailItem = {
                uid: matchedCoa.uid,
                kode: matchedCoa.kode,
                nama: matchedCoa.nama,
                debit: debitVal,
                credit: creditVal,
                amount,
            };

            if (tipe === "asset") assets.push(item);
            else if (tipe === "liability") liabilities.push(item);
            else if (tipe === "equity") equity.push(item);
            else if (tipe === "revenue") revenue.push(item);
            else if (tipe === "expense") expense.push(item);
        });

        const totalAssets = assets.reduce((sum, item) => sum + item.amount, 0);
        const totalLiabilities = liabilities.reduce((sum, item) => sum + item.amount, 0);
        const totalEquity = equity.reduce((sum, item) => sum + item.amount, 0);
        const totalRevenue = revenue.reduce((sum, item) => sum + item.amount, 0);
        const totalExpense = expense.reduce((sum, item) => sum + item.amount, 0);

        return {
            assets,
            liabilities,
            equity,
            revenue,
            expense,
            totalAssets,
            totalLiabilities,
            totalEquity,
            totalRevenue,
            totalExpense,
        };
    }, [journal, flatAccounts]);

    const {
        assets,
        liabilities,
        equity,
        revenue,
        expense,
        totalAssets,
        totalLiabilities,
        totalEquity,
        totalRevenue,
        totalExpense,
    } = sectionsData;

    const netIncome = useMemo(() => {
        return totalRevenue - totalExpense;
    }, [totalRevenue, totalExpense]);

    const equityItems = useMemo(() => {
        // Map and identify SHU Tahun Lalu based on configuration setting
        const mappedEquity = equity.map((item) => {
            const isShuLalu =
                (shuPriorYearsMapping?.chart_of_account_uid &&
                    item.uid === shuPriorYearsMapping.chart_of_account_uid) ||
                (shuPriorYearsMapping?.kode && item.kode === shuPriorYearsMapping.kode) ||
                (!shuPriorYearsMapping &&
                    (item.kode === "3-1200" ||
                        item.nama.toLowerCase().includes("shu tahun lalu") ||
                        item.nama.toLowerCase().includes("sisa hasil usaha tahun lalu") ||
                        item.nama.toLowerCase().includes("laba ditahan")));

            return {
                ...item,
                isShuLalu: !!isShuLalu,
            };
        });

        const regularEquity = mappedEquity.filter((item) => !item.isShuLalu);
        const shuLaluItems = mappedEquity.filter((item) => item.isShuLalu);

        const shuBerjalanItem: BalanceSheetDetailItem = {
            uid: "synthetic-shu-berjalan",
            kode: null,
            nama: "SHU Tahun Berjalan",
            amount: netIncome,
            debit: totalExpense,
            credit: totalRevenue,
        };

        // Posisi SHU Tahun Lalu berada di atas SHU Tahun Berjalan
        return [...regularEquity, ...shuLaluItems, shuBerjalanItem];
    }, [equity, shuPriorYearsMapping, netIncome, totalExpense, totalRevenue]);

    const finalEquityTotal = totalEquity + netIncome;

    const { totalLeftVal, totalRightVal, isBalanced, difference } = useMemo(() => {
        const leftVal = totalAssets;
        const rightVal = totalLiabilities + finalEquityTotal;
        const diff = Math.abs(leftVal - rightVal);
        return {
            totalLeftVal: leftVal,
            totalRightVal: rightVal,
            isBalanced: diff < 0.1,
            difference: diff,
        };
    }, [totalAssets, totalLiabilities, finalEquityTotal]);

    return (
        <div className="space-y-2.5 pb-28 sm:pb-8">
            {/* Header */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                    <div className="p-1.5 bg-indigo-600 text-white rounded-lg sm:rounded-xl shadow-xs shrink-0">
                        <IconBook className="w-4 h-4" />
                    </div>

                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                            <h2 className="text-sm sm:text-lg font-extrabold text-slate-800 dark:text-slate-100 tracking-tight leading-tight truncate">
                                Detail Jurnal Penyesuaian
                            </h2>
                            <span
                                className={cn(
                                    "text-[9px] px-2 py-0.5 rounded-md font-extrabold uppercase tracking-wider border",
                                    journal.status === "draft"
                                        ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/30"
                                        : journal.status === "voided"
                                        ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/30"
                                        : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/30"
                                )}
                            >
                                {journal.status === "draft"
                                    ? `Draft: ${journal.reference_number || "-"}`
                                    : journal.status === "voided"
                                    ? `Voided: ${journal.reference_number || "-"}`
                                    : `Posted: ${journal.reference_number || "-"}`}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => router.push("/admin/accounting/journals")}
                        className="h-9 sm:h-8 px-2.5 sm:px-3 text-xs font-bold rounded-lg sm:rounded-xl border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 text-slate-700 dark:text-slate-300 shadow-xs flex items-center gap-1 cursor-pointer"
                    >
                        <IconArrowLeft className="w-3.5 h-3.5 text-slate-400" />
                        Kembali
                    </Button>
                    {journal.status === "draft" && canManageJournals && (
                        <Button
                            size="sm"
                            onClick={() =>
                                router.push(`/admin/accounting/manual-journal?action=edit&uid=${journal.uid}`)
                            }
                            className="h-9 sm:h-8 px-2.5 sm:px-3 text-xs font-bold rounded-lg sm:rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs flex items-center gap-1 cursor-pointer"
                        >
                            <IconEdit className="w-3.5 h-3.5" />
                            Edit Jurnal
                        </Button>
                    )}
                </div>
            </div>

            {/* Read-Only Journal Metadata Display */}
            <BalanceSheetJournalInfo
                journal={journal}
                showDebitCredit={showDebitCredit}
                onShowDebitCreditChange={setShowDebitCredit}
            />

            {/* Balance Status Visual Card */}
            <BalanceSheetStatusCard
                isBalanced={isBalanced}
                totalAssets={totalLeftVal}
                totalLiabilitiesAndEquity={totalRightVal}
                difference={difference}
                leftLabel="Total Aset (A)"
                rightLabel="Liabilitas + Ekuitas (L + E)"
                leftLegend="Aset"
                rightLegend="Kewajiban & Ekuitas"
                hideUnbalancedButton={true}
                title={isBalanced ? "Jurnal Seimbang (Balanced)" : "Jurnal Belum Seimbang"}
                description={
                    isBalanced
                        ? "Total nilai debit dan kredit telah seimbang tanpa selisih."
                        : "Terdapat selisih saldo antara sisi debit dan kredit yang perlu diperiksa."
                }
            />

            {/* Single-Column Grid */}
            <div className="grid grid-cols-1 gap-2.5">
                <div className="space-y-2.5">
                    <BalanceSheetSectionCard
                        title="Aset"
                        description="Harta kekayaan perusahaan termasuk kas, rekening bank, piutang, dan persediaan."
                        items={assets}
                        total={totalAssets}
                        accentColor="emerald"
                        totalLabel="Total Aset"
                        icon={<IconWallet className="w-3.5 h-3.5 text-emerald-500" />}
                        isEditing={false}
                        showDebitCredit={showDebitCredit}
                        sectionKey="assets"
                        coaList={flatAccounts}
                    />

                    {revenue.length > 0 && (
                        <BalanceSheetSectionCard
                            title="Pendapatan (Revenues)"
                            description="Penerimaan dari omset hasil penjualan barang, pendapatan jasa, maupun penerimaan non-operasional."
                            items={revenue}
                            total={totalRevenue}
                            accentColor="indigo"
                            totalLabel="Total Pendapatan"
                            icon={<IconCoin className="w-3.5 h-3.5 text-indigo-500" />}
                            isEditing={false}
                            showDebitCredit={showDebitCredit}
                            sectionKey="revenue"
                            coaList={flatAccounts}
                        />
                    )}
                </div>

                <div className="space-y-2.5">
                    <BalanceSheetSectionCard
                        title="Kewajiban (Liabilitas)"
                        description="Kewajiban finansial jangka pendek dan jangka panjang perusahaan kepada pihak lain."
                        items={liabilities}
                        total={totalLiabilities}
                        accentColor="amber"
                        totalLabel="Total Kewajiban"
                        icon={<IconCoin className="w-3.5 h-3.5 text-amber-500" />}
                        isEditing={false}
                        showDebitCredit={showDebitCredit}
                        sectionKey="liabilities"
                        coaList={flatAccounts}
                    />

                    <BalanceSheetSectionCard
                        title="Ekuitas"
                        description="Modal pemilik perusahaan beserta laba ditahan dan laba berjalan hasil operasional."
                        items={equityItems}
                        total={finalEquityTotal}
                        accentColor="indigo"
                        totalLabel="Total Ekuitas"
                        icon={<IconTrendingUp className="w-3.5 h-3.5 text-indigo-500" />}
                        isEditing={false}
                        showDebitCredit={showDebitCredit}
                        sectionKey="equity"
                        coaList={flatAccounts}
                    />

                    {expense.length > 0 && (
                        <BalanceSheetSectionCard
                            title="Beban (Expenses)"
                            description="Biaya-biaya operasional, pengeluaran administratif, beban pembelian, serta penyusutan aset."
                            items={expense}
                            total={totalExpense}
                            accentColor="amber"
                            totalLabel="Total Beban"
                            icon={<IconTrendingUp className="w-3.5 h-3.5 text-amber-500" />}
                            isEditing={false}
                            showDebitCredit={showDebitCredit}
                            sectionKey="expense"
                            coaList={flatAccounts}
                        />
                    )}
                </div>
            </div>
        </div>
    );
}
