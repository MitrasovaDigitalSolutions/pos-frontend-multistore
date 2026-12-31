"use client";

import { Button } from "@/components/ui/button";
import type {
    AccountingReportMode,
    BalanceSheetData,
    BalanceSheetDetailCategory,
    ChartOfAccount,
} from "@/features/accounting/types";
import {
    IconCoin,
    IconPrinter,
    IconTrendingUp,
    IconWallet
} from "@tabler/icons-react";
import { useMemo, useState } from "react";
import { FormDatePicker } from "@/components/forms/form-date-picker";
import { PrintConfirmDialog } from "@/features/reports/components/print-confirm-dialog";

import { useCoaMappings } from "@/features/accounting/api/coa-mapping-api";

import { BalanceSheetHeaderFilters } from "./balance-sheet-header-filters";
import { BalanceSheetSectionCard } from "./balance-sheet-section-card";
import { BalanceSheetStatusCard } from "./balance-sheet-status-card";
import { ProfitLossStatusCard } from "./profit-loss-status-card";
import { useBalanceSheetTutorialStore } from "@/stores/balance-sheet-tutorial-store";
import { MOCK_BALANCE_SHEET } from "@/features/accounting/balance-sheet-tutorial/constants/balance-sheet-tutorial-constants";
import { BalanceSheetTutorialController } from "@/features/accounting/balance-sheet-tutorial/components/balance-sheet-tutorial-controller";

interface BalanceSheetPrintFilterValues {
    paperSize: string;
    orientation: string;
    asOfDate: string;
    startDate?: string;
    endDate?: string;
}

interface BalanceSheetDashboardProps {
    asOfDate: string;
    onAsOfDateChange: (val: string) => void;
    data: BalanceSheetData | undefined;
    flatAccounts: ChartOfAccount[] | undefined;
}

export function BalanceSheetDashboard({
    asOfDate,
    onAsOfDateChange,
    data,
    flatAccounts,
}: BalanceSheetDashboardProps) {
    const { data: coaMappings } = useCoaMappings();
    const shuPriorYearsMapping = useMemo(() => {
        return coaMappings?.find(
            (m) => m.transaction_type === "equity" && m.slot === "shu_prior_years"
        );
    }, [coaMappings]);

    const isTutorialRunning = useBalanceSheetTutorialStore((state) => state.isRunning);
    // Demo-safety: saat tutorial berjalan, selalu tampilkan struktur akun contoh
    // yang kaya (memiliki relasi induk-anak & detail kategori) agar tiap spotlight
    // memiliki target nyata dan tidak bergantung pada data pembukuan toko.
    const activeData = isTutorialRunning ? MOCK_BALANCE_SHEET : data;

    const [viewType, setViewType] = useState<AccountingReportMode>("neraca");
    const [showDebitCredit, setShowDebitCredit] = useState<boolean>(true);
    const [isPrintDialogOpen, setIsPrintDialogOpen] = useState<boolean>(false);

    const handlePrintConfirm = (formData: BalanceSheetPrintFilterValues) => {
        const params = new URLSearchParams();
        if (formData.asOfDate) params.append("as_of_date", formData.asOfDate);
        if (formData.startDate) params.append("start_date", formData.startDate);
        if (formData.endDate) params.append("end_date", formData.endDate);
        if (formData.paperSize) params.append("paper_size", formData.paperSize);
        if (formData.orientation) params.append("orientation", formData.orientation);

        const url = `/api/proxy/v1/reports/print/balance-sheet?${params.toString()}`;
        window.open(url, "_blank", "noopener,noreferrer");
    };

    // 1. Calculate section values (Assets, Liabilities, Equity, Revenue, Expense)
    const sectionsData = useMemo(() => {
        return {
            assets: activeData?.assets?.items || [],
            liabilities: activeData?.liabilities?.items || [],
            equity: activeData?.equity?.items || [],
            revenue: activeData?.revenue?.items || [],
            expense: activeData?.expense?.items || [],
            totalAssets: activeData?.assets?.total_assets || 0,
            totalLiabilities: activeData?.liabilities?.total_liabilities || 0,
            totalEquity: activeData?.equity?.total_equity || 0,
            totalRevenue: activeData?.revenue?.total_revenue || 0,
            totalExpense: activeData?.expense?.total_expense || 0,
        };
    }, [activeData]);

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

    // 2. Compute Net Income / SHU
    const shuData = activeData?.shu;
    const netIncome = useMemo(() => {
        if (shuData?.berjalan !== undefined) {
            return shuData.berjalan;
        }
        return totalRevenue - totalExpense;
    }, [shuData, totalRevenue, totalExpense]);

    // 3. Reorganize Equity: attach historical SHU lalu_detail to mapped CoA and append SHU Tahun Berjalan in Neraca view
    const equityItems = useMemo(() => {
        // Recursively find and attach details (lalu_detail) to the mapped SHU Tahun Lalu CoA account
        const attachLaluDetail = (list: typeof equity): typeof equity => {
            return list.map((item) => {
                const updatedItem = { ...item };
                const isShuLalu =
                    (shuPriorYearsMapping?.chart_of_account_uid &&
                        item.uid === shuPriorYearsMapping.chart_of_account_uid) ||
                    (shuPriorYearsMapping?.kode && item.kode === shuPriorYearsMapping.kode) ||
                    (!shuPriorYearsMapping &&
                        (item.kode === "3-1200" ||
                            item.nama.toLowerCase().includes("shu tahun lalu") ||
                            item.nama.toLowerCase().includes("sisa hasil usaha tahun lalu") ||
                            item.nama.toLowerCase().includes("laba ditahan")));

                if (
                    isShuLalu &&
                    shuData?.lalu_detail &&
                    shuData.lalu_detail.length > 0 &&
                    (!item.detail || item.detail.length === 0)
                ) {
                    const detailCategories: BalanceSheetDetailCategory[] = shuData.lalu_detail.map((d) => ({
                        kategori: `SHU Tahun ${d.tahun}`,
                        amount: d.amount,
                        debit: d.amount < 0 ? Math.abs(d.amount) : 0,
                        credit: d.amount > 0 ? d.amount : 0,
                    }));
                    updatedItem.detail = detailCategories;
                }

                const kids = item.children || item.children_recursive;
                if (kids && kids.length > 0) {
                    updatedItem.children = attachLaluDetail(kids);
                }

                return updatedItem;
            });
        };

        const items = attachLaluDetail(equity);

        if (viewType === "neraca") {
            items.push({
                uid: "synthetic-shu-berjalan",
                kode: null,
                nama: "SHU Tahun Berjalan",
                amount: shuData?.berjalan !== undefined ? shuData.berjalan : netIncome,
                debit: totalExpense,
                credit: totalRevenue,
                children: [],
            });
        }
        return items;
    }, [equity, viewType, shuData, shuPriorYearsMapping, netIncome, totalExpense, totalRevenue]);

    const finalEquityTotal =
        viewType === "neraca"
            ? totalEquity + (shuData?.berjalan !== undefined ? shuData.berjalan : netIncome)
            : totalEquity;

    // 4. Compute balance metrics
    const { totalLeftVal, totalRightVal, isBalanced, difference } = useMemo(() => {
        if (viewType === "neraca") {
            const leftVal = totalAssets;
            const rightVal = totalLiabilities + finalEquityTotal;
            const diff = Math.abs(leftVal - rightVal);
            return {
                totalLeftVal: leftVal,
                totalRightVal: rightVal,
                isBalanced: activeData?.is_balanced ?? (diff < 0.1),
                difference: diff,
            };
        } else if (viewType === "laba_rugi") {
            const diff = Math.abs(totalRevenue - totalExpense);
            return {
                totalLeftVal: totalRevenue,
                totalRightVal: totalExpense,
                isBalanced: true,
                difference: diff,
            };
        } else {
            const leftVal = totalAssets + totalExpense;
            const rightVal = totalLiabilities + totalEquity + totalRevenue;
            const diff = Math.abs(leftVal - rightVal);
            return {
                totalLeftVal: leftVal,
                totalRightVal: rightVal,
                isBalanced: activeData?.is_balanced ?? (diff < 0.1),
                difference: diff,
            };
        }
    }, [viewType, totalAssets, totalLiabilities, finalEquityTotal, totalExpense, totalEquity, totalRevenue, activeData?.is_balanced]);

    return (
        <div className="space-y-2.5 sm:space-y-3 pb-28 sm:pb-8">
            {/* Header / Filtering Controls */}
            <BalanceSheetHeaderFilters
                asOfDate={asOfDate}
                onAsOfDateChange={onAsOfDateChange}
                viewType={viewType}
                onViewTypeChange={setViewType}
                showDebitCredit={showDebitCredit}
                onShowDebitCreditChange={setShowDebitCredit}
                extraAction={
                    <div className="flex items-center gap-2 justify-end">
                        <Button
                            id="neraca-btn-print"
                            type="button"
                            onClick={() => setIsPrintDialogOpen(true)}
                            disabled={!activeData}
                            className="h-9 sm:h-8 px-2.5 sm:px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg sm:rounded-xl flex items-center justify-center gap-1.5 font-bold text-xs shadow-xs cursor-pointer transition-all"
                        >
                            <IconPrinter className="w-3.5 h-3.5" />
                            <span className="sm:hidden">PDF</span>
                            <span className="hidden sm:inline">Cetak PDF</span>
                        </Button>
                    </div>
                }
            />

            {/* Status Visual Card (Neraca vs Laba Rugi vs Equation) */}
            {viewType === "laba_rugi" ? (
                <ProfitLossStatusCard
                    totalRevenue={totalRevenue}
                    totalExpense={totalExpense}
                    netIncome={netIncome}
                />
            ) : (
                <BalanceSheetStatusCard
                    isBalanced={isBalanced}
                    totalAssets={totalLeftVal}
                    totalLiabilitiesAndEquity={totalRightVal}
                    difference={difference}
                    leftLabel={viewType === "neraca" ? "Total Aset (A)" : "Total Aset + Beban (A + B)"}
                    rightLabel={viewType === "neraca" ? "Liabilitas + Ekuitas (L + E)" : "Liabilitas + Ekuitas + Pendapatan (L + E + P)"}
                    leftLegend={viewType === "neraca" ? "Aset" : "Aset & Beban"}
                    rightLegend={viewType === "neraca" ? "Kewajiban & Ekuitas" : "Liabilitas, Ekuitas & Pendapatan"}
                />
            )}

            {/* Mode: NERACA (Aset, Liabilitas, Ekuitas) */}
            {viewType === "neraca" && (
                <div className="grid grid-cols-1 gap-2.5 sm:gap-3">
                    {/* Left Column: Aset */}
                    <div className="space-y-2.5 sm:space-y-3" id="neraca-section-assets">
                        <BalanceSheetSectionCard
                            title="Aset"
                            description="Harta kekayaan perusahaan termasuk kas, rekening bank, piutang, dan stok persediaan barang dagang."
                            items={assets}
                            total={totalAssets}
                            accentColor="emerald"
                            totalLabel="Total Aset"
                            icon={<IconWallet className="w-4.5 h-4.5 text-emerald-500" />}
                            isEditing={false}
                            showDebitCredit={showDebitCredit}
                            sectionKey="assets"
                            coaList={flatAccounts || []}
                        />
                    </div>

                    {/* Right Column: Liabilitas & Ekuitas */}
                    <div className="space-y-2.5 sm:space-y-3" id="neraca-section-liabilities-equity">
                        <BalanceSheetSectionCard
                            title="Kewajiban (Liabilitas)"
                            description="Kewajiban finansial jangka pendek dan jangka panjang perusahaan kepada pihak lain."
                            items={liabilities}
                            total={totalLiabilities}
                            accentColor="amber"
                            totalLabel="Total Kewajiban"
                            icon={<IconCoin className="w-4.5 h-4.5 text-amber-500" />}
                            isEditing={false}
                            showDebitCredit={showDebitCredit}
                            sectionKey="liabilities"
                            coaList={flatAccounts || []}
                        />

                        <BalanceSheetSectionCard
                            title="Ekuitas"
                            description="Modal pemilik perusahaan beserta laba ditahan dan laba berjalan hasil operasional."
                            items={equityItems}
                            total={finalEquityTotal}
                            accentColor="indigo"
                            totalLabel="Total Ekuitas"
                            icon={<IconTrendingUp className="w-4.5 h-4.5 text-indigo-500" />}
                            isEditing={false}
                            showDebitCredit={showDebitCredit}
                            sectionKey="equity"
                            coaList={flatAccounts || []}
                        />
                    </div>
                </div>
            )}

            {/* Mode: LABA RUGI (Pendapatan & Beban) */}
            {viewType === "laba_rugi" && (
                <div className="grid grid-cols-1 gap-2.5 sm:gap-3">
                    {/* Left Column: Pendapatan */}
                    <div className="space-y-2.5 sm:space-y-3">
                        <BalanceSheetSectionCard
                            title="Pendapatan (Revenues)"
                            description="Penerimaan dari omset hasil penjualan barang, pendapatan jasa, maupun penerimaan non-operasional."
                            items={revenue}
                            total={totalRevenue}
                            accentColor="emerald"
                            totalLabel="Total Pendapatan"
                            icon={<IconCoin className="w-4.5 h-4.5 text-emerald-500" />}
                            isEditing={false}
                            showDebitCredit={showDebitCredit}
                            sectionKey="revenue"
                            coaList={flatAccounts || []}
                        />
                    </div>

                    {/* Right Column: Beban & HPP */}
                    <div className="space-y-2.5 sm:space-y-3">
                        <BalanceSheetSectionCard
                            title="Beban & HPP (Expenses)"
                            description="Harga Pokok Penjualan (HPP), biaya gaji tenaga kerja, pengeluaran operasional umum, dan biaya penyusutan."
                            items={expense}
                            total={totalExpense}
                            accentColor="amber"
                            totalLabel="Total Beban & HPP"
                            icon={<IconTrendingUp className="w-4.5 h-4.5 text-amber-500" />}
                            isEditing={false}
                            showDebitCredit={showDebitCredit}
                            sectionKey="expense"
                            coaList={flatAccounts || []}
                        />
                    </div>
                </div>
            )}

            {/* Mode: PERSAMAAN AKUNTANSI (All-In-One Equation) */}
            {viewType === "equation" && (
                <div className="grid grid-cols-1 gap-2.5 sm:gap-3">
                    {/* Left Column: Aset & Beban */}
                    <div className="space-y-2.5 sm:space-y-3">
                        <BalanceSheetSectionCard
                            title="Aset"
                            description="Harta kekayaan perusahaan termasuk kas, rekening bank, piutang, dan stok persediaan barang dagang."
                            items={assets}
                            total={totalAssets}
                            accentColor="emerald"
                            totalLabel="Total Aset"
                            icon={<IconWallet className="w-4.5 h-4.5 text-emerald-500" />}
                            isEditing={false}
                            showDebitCredit={showDebitCredit}
                            sectionKey="assets"
                            coaList={flatAccounts || []}
                        />

                        <BalanceSheetSectionCard
                            title="Beban (Expenses)"
                            description="Biaya-biaya operasional, pengeluaran administratif, beban pembelian, serta penyusutan aset."
                            items={expense}
                            total={totalExpense}
                            accentColor="amber"
                            totalLabel="Total Beban"
                            icon={<IconTrendingUp className="w-4.5 h-4.5 text-amber-500" />}
                            isEditing={false}
                            showDebitCredit={showDebitCredit}
                            sectionKey="expense"
                            coaList={flatAccounts || []}
                        />
                    </div>

                    {/* Right Column: Liabilitas, Ekuitas & Pendapatan */}
                    <div className="space-y-2.5 sm:space-y-3">
                        <BalanceSheetSectionCard
                            title="Kewajiban (Liabilitas)"
                            description="Kewajiban finansial jangka pendek dan jangka panjang perusahaan kepada pihak lain."
                            items={liabilities}
                            total={totalLiabilities}
                            accentColor="amber"
                            totalLabel="Total Kewajiban"
                            icon={<IconCoin className="w-4.5 h-4.5 text-amber-500" />}
                            isEditing={false}
                            showDebitCredit={showDebitCredit}
                            sectionKey="liabilities"
                            coaList={flatAccounts || []}
                        />

                        <BalanceSheetSectionCard
                            title="Ekuitas"
                            description="Modal pemilik perusahaan beserta laba ditahan dan laba berjalan hasil operasional."
                            items={equityItems}
                            total={finalEquityTotal}
                            accentColor="indigo"
                            totalLabel="Total Ekuitas"
                            icon={<IconTrendingUp className="w-4.5 h-4.5 text-indigo-500" />}
                            isEditing={false}
                            showDebitCredit={showDebitCredit}
                            sectionKey="equity"
                            coaList={flatAccounts || []}
                        />

                        <BalanceSheetSectionCard
                            title="Pendapatan (Revenues)"
                            description="Penerimaan dari omset hasil penjualan barang, pendapatan jasa, maupun penerimaan non-operasional."
                            items={revenue}
                            total={totalRevenue}
                            accentColor="indigo"
                            totalLabel="Total Pendapatan"
                            icon={<IconCoin className="w-4.5 h-4.5 text-indigo-500" />}
                            isEditing={false}
                            showDebitCredit={showDebitCredit}
                            sectionKey="revenue"
                            coaList={flatAccounts || []}
                        />
                    </div>
                </div>
            )}

            <PrintConfirmDialog<BalanceSheetPrintFilterValues>
                open={isPrintDialogOpen}
                onOpenChange={setIsPrintDialogOpen}
                onConfirm={handlePrintConfirm}
                defaultValues={{
                    paperSize: "A4",
                    orientation: "portrait",
                    asOfDate: asOfDate,
                    startDate: "",
                    endDate: "",
                }}
            >
                <FormDatePicker<BalanceSheetPrintFilterValues>
                    name="asOfDate"
                    label="Per Tanggal (Cutoff)"
                    placeholder="Pilih Tanggal Cutoff..."
                    clearable={false}
                />
            </PrintConfirmDialog>
            <BalanceSheetTutorialController />
        </div>
    );
}
