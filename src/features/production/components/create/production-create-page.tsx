"use client";

import { useState } from "react";
import { FormProvider } from "react-hook-form";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { AccessDeniedState } from "@/components/ui/access-denied-state";
import { FormDatePicker } from "@/components/forms/form-date-picker";
import { FormInput } from "@/components/forms/form-input";
import { ROUTES } from "@/constants/routes";
import { IconAlertTriangle, IconArrowLeft } from "@tabler/icons-react";
import { PRODUCTION_ALLOCATION_LABELS } from "../../constants/production-constants";
import { useProductionCreate } from "../../hooks/use-production-create";
import type { ProductionCreateInput } from "../../schemas/production-schema";
import { ProductionOutputsSection } from "./production-outputs-section";
import { ProductionHppEstimationCard } from "./production-hpp-estimation-card";
import { ProductionMaterialsSection } from "./production-materials-section";
import { ProductionBatchExpensesCard } from "./production-batch-expenses-card";
import { ProductionSummaryCard } from "./production-summary-card";

interface ProductionCreatePageProps {
    productionUid?: string;
    copyFromUid?: string | null;
}

export function ProductionCreatePage({
    productionUid,
    copyFromUid,
}: ProductionCreatePageProps = {}) {
    const [isConfirmCompleteOpen, setIsConfirmCompleteOpen] = useState(false);

    const {
        methods,
        materialsArray,
        additionalCostsArray,
        outputsArray,
        productsMap,
        watchedMaterials,
        watchedAdditionalCosts,
        watchedOutputs,
        summary,
        canManageBatchExpenses,
        cashAccounts,
        selectedCashAccount,
        isCashBalanceInsufficient,
        isLoadingCashAccounts,
        nonRecurringCategories,
        recurringCategories,
        isLoadingExpenseCategories,
        lastScannedMaterialUid,
        setLastScannedMaterialUid,
        lastScannedOutputUid,
        setLastScannedOutputUid,
        handleOutputProductFound,
        handleAddSeriesProducts,
        handleRemoveOutputItem,
        handleMaterialProductFound,
        handleAddAdditionalCost,
        handleRemoveAdditionalCost,
        handleSaveDraft,
        handleComplete,
        handleSaveDraftAndRedirectReceiving,
        isPending,
        isEdit,
        isDetailLoading,
        isLegacyHybridDraft,
        copiedFromLabel,
        hasManagePermission,
        sessionStatus,
        sourceProduction,
        router,
    } = useProductionCreate({ productionUid, copyFromUid });

    if (sessionStatus === "loading") {
        return (
            <div className="space-y-4 animate-pulse pb-28 sm:pb-8">
                <div className="h-20 rounded-2xl bg-white border border-slate-100 p-4" />
                <div className="h-64 rounded-2xl bg-white border border-slate-100 p-4" />
            </div>
        );
    }

    if (!hasManagePermission) {
        return (
            <AccessDeniedState
                description="Anda tidak memiliki izin untuk mencatat transaksi produksi aktual."
                requiredPermission="manage_production"
                showBackButton={true}
            />
        );
    }

    const handleRequestComplete = async () => {
        methods.setValue("status", "completed");
        const isValid = await methods.trigger();
        if (isValid) {
            if (summary.hasInsufficientStock) {
                toast.error(
                    "Stok bahan baku belum mencukupi. Simpan sebagai Draft dan buka Penerimaan Barang terlebih dahulu.",
                );
                return;
            }
            if (isCashBalanceInsufficient) {
                toast.error(
                    `Saldo ${selectedCashAccount?.nama || "akun kas"} tidak mencukupi untuk biaya langsung batch.`,
                );
                return;
            }
            setIsConfirmCompleteOpen(true);
        } else {
            const errors = methods.formState.errors;
            if (errors.cash_account_uid?.message) {
                toast.error(errors.cash_account_uid.message);
            } else {
                toast.error("Harap periksa kelengkapan formulir produksi sebelum menyelesaikan.");
            }
        }
    };

    const pageTitle = isEdit ? "Edit Draft Produksi Aktual" : "Catat Produksi Aktual";

    return (
        <FormProvider {...methods}>
            <div className="space-y-4 pb-28 sm:pb-8">
                {/* Header Navigation + Tanggal & Batch (Sesuai Screenshot 2) */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 px-4 bg-white border border-slate-200/80 rounded-2xl shadow-2xs">
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => router.push(ROUTES.ADMIN_PRODUCTION)}
                            className="h-9 w-9 p-0 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
                            title="Kembali ke Riwayat Produksi"
                        >
                            <IconArrowLeft size={16} />
                        </Button>
                        <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight">
                                    {pageTitle}
                                </h2>
                                {copiedFromLabel && (
                                    <Badge
                                        variant="outline"
                                        className="bg-emerald-50 text-emerald-800 border-emerald-200 text-[10px] font-bold px-2.5 py-0.5 rounded-full"
                                    >
                                        {copiedFromLabel}
                                    </Badge>
                                )}
                                {isEdit && sourceProduction?.nomor_produksi && (
                                    <Badge
                                        variant="outline"
                                        className="bg-slate-100 text-slate-700 border-slate-200 font-mono text-[10px] font-bold px-2 py-0.5"
                                    >
                                        {sourceProduction.nomor_produksi}
                                    </Badge>
                                )}
                                {isLegacyHybridDraft && (
                                    <Badge
                                        variant="outline"
                                        className="bg-amber-50 text-amber-800 border-amber-200 text-[10px] font-bold px-2 py-0.5"
                                    >
                                        Mode Historis: {PRODUCTION_ALLOCATION_LABELS.actual_hybrid}
                                    </Badge>
                                )}
                            </div>
                            <p className="text-[11px] text-slate-500">
                                Isi hasil jadi per SKU, bahan terpakai, &amp; biaya proses opsional — HPP bahan baku &amp; sisa dihitung otomatis.
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 w-full lg:w-[440px] shrink-0">
                        <div className="sm:col-span-5">
                            <FormDatePicker<ProductionCreateInput>
                                name="tanggal_mulai"
                                label="Tanggal *"
                                placeholder="Pilih tanggal"
                                disabled={isPending || isDetailLoading}
                            />
                        </div>
                        <div className="sm:col-span-7">
                            <FormInput<ProductionCreateInput>
                                name="catatan"
                                label="Batch / Keterangan"
                                placeholder="Contoh: Batch Produksi #1 / Shift Pagi"
                                disabled={isPending || isDetailLoading}
                                className="h-9 text-xs"
                            />
                        </div>
                    </div>
                </div>

                {/* Main 2-Column Split */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
                    {/* Kolom Kiri: Card 1 (Hasil Barang Jadi) + Info Estimasi HPP */}
                    <div className="xl:col-span-6 space-y-4">
                        <ProductionOutputsSection
                            productsMap={productsMap}
                            fields={outputsArray.fields}
                            watchedOutputs={watchedOutputs}
                            outputBreakdowns={summary.outputBreakdowns}
                            totalQtyGood={summary.totalQtyGood}
                            totalQtyReject={summary.totalQtyReject}
                            onProductFound={handleOutputProductFound}
                            onAddSeriesProducts={handleAddSeriesProducts}
                            onRemoveItem={handleRemoveOutputItem}
                            disabled={isPending || isDetailLoading}
                            lastScannedUid={lastScannedOutputUid}
                            onClearScannedUid={() => setLastScannedOutputUid(null)}
                        />

                        <div className="hidden xl:block">
                            <ProductionHppEstimationCard summary={summary} />
                        </div>
                    </div>

                    {/* Kolom Kanan: Card 2 (Bahan Baku Terpakai) + Card 3 (Pengeluaran Langsung Batch) */}
                    <div className="xl:col-span-6 space-y-4">
                        <ProductionMaterialsSection
                            productsMap={productsMap}
                            fields={materialsArray.fields}
                            watchedMaterials={watchedMaterials}
                            materialBreakdowns={summary.materialBreakdowns}
                            totalBiayaBahan={summary.totalBiayaBahan}
                            onProductFound={handleMaterialProductFound}
                            onRemoveItem={(idx) => materialsArray.remove(idx)}
                            onSaveDraftAndBuyMaterial={handleSaveDraftAndRedirectReceiving}
                            isSavingDraftForReceiving={isPending}
                            disabled={isPending || isDetailLoading}
                            lastScannedUid={lastScannedMaterialUid}
                            onClearScannedUid={() => setLastScannedMaterialUid(null)}
                        />

                        <ProductionBatchExpensesCard
                            canManageBatchExpenses={canManageBatchExpenses}
                            fields={additionalCostsArray.fields}
                            watchedAdditionalCosts={watchedAdditionalCosts}
                            cashAccounts={cashAccounts}
                            selectedCashAccount={selectedCashAccount}
                            isCashBalanceInsufficient={isCashBalanceInsufficient}
                            isLoadingCashAccounts={isLoadingCashAccounts}
                            nonRecurringCategories={nonRecurringCategories}
                            recurringCategories={recurringCategories}
                            isLoadingExpenseCategories={isLoadingExpenseCategories}
                            totalQtyKotor={summary.totalQtyKotor}
                            totalPengeluaranKasBatch={summary.totalPengeluaranKasBatch}
                            onAddAdditionalCost={handleAddAdditionalCost}
                            onRemoveAdditionalCost={handleRemoveAdditionalCost}
                            disabled={isPending || isDetailLoading}
                        />
                    </div>
                </div>

                {/* Mobile/Tablet: Estimasi HPP paling bawah setelah daftar bahan & biaya batch */}
                <div className="xl:hidden">
                    <ProductionHppEstimationCard summary={summary} />
                </div>

                {/* Sticky Bottom Bar */}
                <ProductionSummaryCard
                    summary={summary}
                    materialsCount={materialsArray.fields.length}
                    outputsCount={outputsArray.fields.length}
                    isPending={isPending || isDetailLoading}
                    isEdit={isEdit}
                    onSaveDraft={handleSaveDraft}
                    onComplete={handleRequestComplete}
                />

                {/* Confirmation Dialog */}
                <ConfirmDialog
                    open={isConfirmCompleteOpen}
                    onOpenChange={setIsConfirmCompleteOpen}
                    title="Simpan &amp; Selesaikan Batch Produksi?"
                    variant="warning"
                    description={
                        <div className="space-y-2 text-left">
                            <p>
                                Batch ini akan langsung diselesaikan dan membuka halaman ringkasan mutasi stok.
                            </p>
                            <div className="flex items-start gap-2 p-2.5 bg-amber-50 border border-amber-200/70 rounded-xl text-amber-900 text-[11px] leading-relaxed">
                                <IconAlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                                <span>
                                    Sistem akan <strong>memotong stok bahan baku</strong>, menambah stok barang bagus (
                                    <strong>{summary.totalQtyGood} unit</strong>), mencatat rugi reject (
                                    <strong>{summary.totalQtyReject} unit</strong> ke akun <strong>5-6500</strong>),{" "}
                                    {summary.totalPengeluaranKasBatch > 0
                                        ? "memotong saldo Kas sebesar biaya langsung batch sebagai Expense resmi, "
                                        : ""}
                                    dan memposting jurnal GL.
                                </span>
                            </div>
                        </div>
                    }
                    confirmText="Ya, Simpan &amp; Selesai"
                    cancelText="Periksa Kembali"
                    isLoading={isPending}
                    onConfirm={async () => {
                        setIsConfirmCompleteOpen(false);
                        handleComplete();
                    }}
                />
            </div>
        </FormProvider>
    );
}
