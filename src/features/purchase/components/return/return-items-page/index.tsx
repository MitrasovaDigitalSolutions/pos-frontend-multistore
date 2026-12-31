"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AccessDeniedState } from "@/components/ui/access-denied-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

import { IconArrowLeft, IconBarcode, IconCheck, IconSparkles, IconUpload } from "@tabler/icons-react";
import { useAppRouter } from "@/hooks/use-app-router";
import { useMemo, useState } from "react";
import { FormProvider, useWatch } from "react-hook-form";
import { ReturnFinalizeDialog } from "../return-finalize-dialog";
import { toast } from "sonner";
import { usePurchaseReturnDetail } from "../../../api/purchase-api";
import type { PurchaseReturn } from "../../../types";
import { BarcodeInput } from "@/components/shared/barcode-input";
import { BulkSubmitBar } from "../../shared/bulk-submit-bar";
import { RETURN_STATUS } from "@/constants/purchase";
import { ReturnItemsTable } from "./return-items-table";
import { ReturnInstructionPanel } from "./return-instruction-panel";
import { useReturnFlow } from "@/features/purchase/hooks/use-return-flow";
import { ReturnHeaderCard } from "./return-header-card";
import { usePurchaseTutorialStore } from "@/stores/purchase-tutorial-store";
import { getPurchaseItemsStore } from "@/stores/purchase-items-store";
import { MOCK_RETURN_HEADER_INPUT, MOCK_RETURN_ITEMS } from "@/features/purchase/tutorial/constants/purchase-tutorial-constants";

interface ReturnItemsPageProps {
    returnId: string;
}

export function ReturnItemsPage({ returnId }: ReturnItemsPageProps) {
    const isNew = !returnId || returnId === "new";
    const { data: returnObj, isLoading: returnLoading, error } = usePurchaseReturnDetail(
        isNew ? null : returnId
    );
    const router = useAppRouter();

    if (returnLoading) {
        return <ReturnPageSkeleton />;
    }

    if (error || (!isNew && !returnObj)) {
        return (
            <div className="p-8 text-center bg-white border border-slate-100 rounded-2xl shadow-sm max-w-md mx-auto mt-12">
                <p className="text-sm font-bold text-slate-800">Error</p>
                <p className="text-xs text-slate-400 mt-1">
                    Dokumen Retur tidak ditemukan atau terjadi kesalahan saat memuat data.
                </p>
                <Button
                    onClick={() => router.push("/admin/purchase/return")}
                    className="mt-4 bg-slate-800 hover:bg-slate-900 text-white text-xs rounded-xl"
                >
                    Kembali ke Daftar Retur
                </Button>
            </div>
        );
    }

    if (returnObj && returnObj.status !== RETURN_STATUS.DRAFT) {
        return (
            <AccessDeniedState
                title="Status Terkunci"
                description="Hanya Dokumen Retur berstatus Draft yang dapat diubah daftar barangnya."
                showBackButton={true}
            />
        );
    }

    return <ReturnItemsContainer returnId={returnId} returnObj={returnObj} />;
}

function ReturnItemsContainer({ returnId, returnObj }: { returnId: string; returnObj?: PurchaseReturn }) {
    const router = useAppRouter();
    const [activeId, setActiveId] = useState(returnId);
    const [activeReturn, setActiveReturn] = useState<PurchaseReturn | undefined>(returnObj);
    const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);

    const isTutorialRunning = usePurchaseTutorialStore((state) => state.isRunning);
    const activeTutorial = usePurchaseTutorialStore((state) => state.activeTutorial);
    const isReturnTutorial = isTutorialRunning && activeTutorial === "return_create";
    const tutorialDialog = usePurchaseTutorialStore((state) => state.activeDialog);

    const handleSaveSuccess = (uid: string, responseData?: PurchaseReturn) => {
        window.history.replaceState(null, "", `/admin/purchase/return/${uid}/items`);
        setActiveId(uid);
        if (responseData) {
            setActiveReturn(responseData);
        }
    };

    const {
        isCurrentNew,
        items,
        activeItems,
        activeTotalValue,
        returnLimitsMap,
        supplierSelectProps,
        receivingSelectProps,
        receivingId,
        isFinalizeOpen,
        setIsFinalizeOpen,
        isPending,
        headerForm,
        handleProductFound,
        handleSaveClick,
        handleFinalizeClick,
        handleFinalizeConfirm,
        clearAll,
        updateItem,
    } = useReturnFlow({
        returnId: activeId,
        returnObj: activeReturn,
        onSaveSuccess: handleSaveSuccess,
    });

    const watchedSupplierUid = useWatch({ control: headerForm.control, name: "supplier_uid" });
    const watchedReceivingUid = useWatch({ control: headerForm.control, name: "receiving_uid" });

    const draftReturnObj = useMemo(
        () =>
            ({
                nomor_retur: "Akan Dibuat Otomatis",
                total_nominal: activeTotalValue,
                supplier_uid: watchedSupplierUid,
                receiving_uid: watchedReceivingUid,
            }) as unknown as PurchaseReturn,
        [activeTotalValue, watchedSupplierUid, watchedReceivingUid]
    );

    const effectiveFinalizeOpen = isReturnTutorial ? tutorialDialog === "return_finalize" : isFinalizeOpen;

    const reasons = [
        { value: "damaged", label: "Rusak / Cacat" },
        { value: "expired", label: "Kadaluarsa" },
        { value: "wrong_product", label: "Salah Kirim" },
        { value: "other", label: "Lainnya" },
    ];

    const handleResetClick = () => {
        setIsResetDialogOpen(true);
    };

    return (
        <FormProvider {...headerForm}>
            <div className="space-y-6 pb-36 sm:pb-32">
                {/* Header info / Breadcrumb */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-4">
                        <Button
                            type="button"
                            onClick={() => router.push("/admin/purchase/return")}
                            variant="outline"
                            className="p-2 h-9 w-9 rounded-xl border-slate-200 text-slate-500 hover:text-slate-900 bg-white cursor-pointer"
                        >
                            <IconArrowLeft size={18} />
                        </Button>
                        <div>
                            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                <span>{isCurrentNew ? "Buat Retur Pembelian Baru" : `Input Barang Retur — ${activeReturn?.nomor_retur}`}</span>
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold border bg-amber-50 text-amber-700 border-amber-100">
                                    Draft
                                </span>
                            </h2>
                            <p className="text-xs text-slate-400 font-sans">
                                Lengkapi referensi faktur penerimaan dan barang yang ingin dikembalikan.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Scanning and Info Panel */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Scanner and Items Table */}
                    <div className="lg:col-span-8 space-y-6">
                        {/* Barcode scanner box */}
                        <div id="ret-barcode-box" className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4">
                            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-50">
                                <div className="flex items-center gap-2">
                                    <div className="bg-emerald-50 text-emerald-600 p-1.5 rounded-lg border border-emerald-100/30">
                                        <IconBarcode size={18} />
                                    </div>
                                    <h3 className="text-xs font-bold text-slate-900 font-sans">Scan Barcode Retur</h3>
                                </div>

                                {isTutorialRunning && (
                                    <button
                                        type="button"
                                        id="btn-ret-seeder"
                                        onClick={() => {
                                            const retStore = getPurchaseItemsStore("new", "return");
                                            retStore.setState({
                                                items: [...MOCK_RETURN_ITEMS],
                                                headerData: {
                                                    purchase_order_uid: MOCK_RETURN_HEADER_INPUT.receiving_uid,
                                                    supplier_uid: MOCK_RETURN_HEADER_INPUT.supplier_uid,
                                                    tanggal_terima: MOCK_RETURN_HEADER_INPUT.tanggal_retur,
                                                    catatan: MOCK_RETURN_HEADER_INPUT.catatan,
                                                },
                                                lastUpdated: Date.now(),
                                            });
                                            headerForm.setValue("receiving_uid", MOCK_RETURN_HEADER_INPUT.receiving_uid, { shouldValidate: true });
                                            headerForm.setValue("supplier_uid", MOCK_RETURN_HEADER_INPUT.supplier_uid, { shouldValidate: true });
                                            headerForm.setValue("tanggal_retur", MOCK_RETURN_HEADER_INPUT.tanggal_retur, { shouldValidate: true });
                                            headerForm.setValue("catatan", MOCK_RETURN_HEADER_INPUT.catatan, { shouldValidate: true });
                                            toast.success("Seeder barang demo retur berhasil ditambahkan!");
                                        }}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11px] font-bold transition-all shadow-xs cursor-pointer active:scale-95"
                                        title="Klik untuk mengisi data seeder contoh retur"
                                    >
                                        <IconSparkles size={13} className="text-emerald-600 animate-pulse" />
                                        <span>Seeder Demo Retur</span>
                                    </button>
                                )}
                            </div>

                            <BarcodeInput
                                isJasa={false}
                                onProductFound={handleProductFound}
                                onError={(msg) => toast.error(msg)}
                                disabled={isPending || !receivingId}
                                placeholder={receivingId ? "Scan barcode distributor atau masukkan kode produk..." : "Harap pilih referensi faktur penerimaan terlebih dahulu..."}
                            />
                        </div>

                        {/* Table of items */}
                        <div className="bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden pb-24">
                            <ReturnItemsTable
                                items={items}
                                isPending={isPending}
                                updateItem={updateItem}
                                returnLimitsMap={returnLimitsMap}
                                reasons={reasons}
                                activeItems={activeItems}
                                activeTotalValue={activeTotalValue}
                            />
                        </div>
                    </div>

                    {/* Sidebar Info/Instruction */}
                    <div className="lg:col-span-4 space-y-6">
                        <ReturnHeaderCard
                            form={headerForm}
                            supplierSelectProps={supplierSelectProps}
                            receivingSelectProps={receivingSelectProps}
                            receivingId={receivingId}
                            disabled={isPending}
                        />
                        <ReturnInstructionPanel />
                    </div>
                </div>

                {/* Sticky Bottom Bar */}
                <div id="ret-submit-bar">
                    <BulkSubmitBar
                        itemCount={activeItems.reduce((acc, i) => acc + i.kuantitas, 0)}
                        productCount={activeItems.length}
                        total={activeTotalValue}
                        onSubmit={handleFinalizeClick}
                        onSecondarySubmit={handleSaveClick}
                        onReset={handleResetClick}
                        isSubmitting={isPending}
                        submitLabel="Proses Retur"
                        submitIcon={<IconCheck size={16} />}
                        secondarySubmitLabel="Simpan Retur"
                        secondarySubmitIcon={<IconUpload size={16} />}
                    />
                </div>

                {/* Return Finalize Dialog */}
                {(activeReturn || (isCurrentNew && effectiveFinalizeOpen)) && (
                    <ReturnFinalizeDialog
                        open={effectiveFinalizeOpen}
                        onOpenChange={(val) => {
                            setIsFinalizeOpen(val);
                            if (isReturnTutorial) {
                                usePurchaseTutorialStore.getState().setActiveDialog(val ? "return_finalize" : null);
                            }
                        }}
                        returnObj={activeReturn || draftReturnObj}
                        onConfirm={handleFinalizeConfirm}
                        isPending={isPending}
                    />
                )}

                {/* Reset Confirmation Dialog */}
                <ConfirmDialog
                    open={isResetDialogOpen}
                    onOpenChange={setIsResetDialogOpen}
                    title="Kosongkan Retur?"
                    description="Apakah Anda yakin ingin mengosongkan seluruh daftar barang dan input form retur di halaman ini? Semua data belum tersimpan akan hilang."
                    confirmText="Ya, Kosongkan"
                    cancelText="Batal"
                    variant="danger"
                    onConfirm={() => {
                        clearAll();
                        setIsResetDialogOpen(false);
                        toast.info("Daftar retur lokal berhasil dikosongkan.");
                    }}
                />
            </div>
        </FormProvider>
    );
}

function ReturnPageSkeleton() {
    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <Skeleton className="h-9 w-9 rounded-xl" />
                <div className="space-y-2">
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-3 w-72" />
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 space-y-6">
                    <div className="bg-white border border-slate-100 rounded-2xl p-5 space-y-4">
                        <Skeleton className="h-4 w-32" />
                        <div className="grid grid-cols-2 gap-4">
                            <Skeleton className="h-10 rounded-xl" />
                            <Skeleton className="h-10 rounded-xl" />
                        </div>
                    </div>
                </div>
                <div className="lg:col-span-4">
                    <Skeleton className="h-44 rounded-2xl" />
                </div>
            </div>
        </div>
    );
}
