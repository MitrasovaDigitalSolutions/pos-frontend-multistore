"use client";

import { useState } from "react";
import { BaseDialog } from "@/components/ui/base-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ProductBarcodeDialog } from "@/components/shared/product-barcode-dialog";
import {
    IconBarcode,
    IconCheck,
    IconInfoCircle,
    IconLoader2,
    IconPackage,
    IconShieldCheck,
} from "@tabler/icons-react";
import { FormProvider } from "react-hook-form";
import type { Product } from "../types";
import { useProductFormDialog } from "../hooks/use-product-form-dialog";
import { useIsCentralStore } from "@/hooks/use-active-store";
import { useBranchPolicy } from "@/hooks/use-branch-policy";
import { ProductMediaColumn } from "./form/product-media-column";
import { ProductIdentityColumn } from "./form/product-identity-column";
import { ProductPricingColumn } from "./form/product-pricing-column";

interface ProductFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    editingProduct: Product | null;
    duplicateProduct?: Product | null;
    initialName?: string;
    onSuccess?: (product: Product) => void;
    infoMessage?: string;
    disablePointerDismissal?: boolean;
}

export function ProductFormDialog({
    open,
    onOpenChange,
    editingProduct,
    duplicateProduct,
    initialName,
    onSuccess,
    infoMessage,
    disablePointerDismissal,
}: ProductFormDialogProps) {
    const [barcodeModalOpen, setBarcodeModalOpen] = useState(false);

    const {
        methods,
        isPending,
        productType,
        handleProductTypeChange,
        categorySelectProps,
        brandSelectProps,
        unitSelectProps,
        onSubmit,
        onError,
        initialImageUrl,
        profitPerUnit,
        margin,
        isGrosir,
        handleHargaBeliChange,
        handleHargaChange,
        handleMarginChange,
        handleHargaGrosirChange,
        handleMinQtyGrosirChange,
        handleHargaGrosirTotalChange,
    } = useProductFormDialog({
        open,
        onOpenChange,
        editingProduct,
        duplicateProduct,
        initialName,
        onSuccess,
    });

    const { handleSubmit, watch } = methods;

    const activeBarcode = editingProduct?.barcode || watch("barcode");
    const activeProductName = editingProduct?.nama || watch("nama");
    const activePrice = editingProduct?.harga_jual ?? editingProduct?.harga ?? watch("harga");

    const isCentralStore = useIsCentralStore();
    const canEditProductPrice = useBranchPolicy("branch_can_edit_product_price");
    const canEditMasterData = useBranchPolicy("branch_can_edit_master_data");
    const isEditing = Boolean(editingProduct);
    const canEditAny = isCentralStore || canEditMasterData || canEditProductPrice;
    const isReadOnlyMode = isEditing && !canEditAny;

    return (
        <>
            <BaseDialog
                open={open}
                onOpenChange={onOpenChange}
                disablePointerDismissal={disablePointerDismissal ?? Boolean(editingProduct?.uid?.startsWith("mock-"))}
                title={
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm shadow-emerald-500/20 shrink-0">
                            <IconPackage size={18} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h4 className="text-sm font-bold text-slate-900 leading-tight">
                                    {editingProduct
                                        ? isReadOnlyMode
                                            ? "Detail Produk (Hanya Lihat)"
                                            : "Edit Detail Produk"
                                        : duplicateProduct
                                            ? "Duplikat Produk Baru"
                                            : "Tambah Produk Baru"}
                                </h4>
                                <Badge
                                    variant={isReadOnlyMode ? "secondary" : editingProduct ? "secondary" : duplicateProduct ? "warning" : "success"}
                                    className="text-[9px] px-1.5 py-0 font-bold"
                                >
                                    {isReadOnlyMode
                                        ? "Hanya Lihat"
                                        : editingProduct
                                            ? "Edit Mode"
                                            : duplicateProduct
                                                ? "Salin Data"
                                                : "Katalog Master"}
                                </Badge>
                            </div>
                            <p className="text-[11px] text-slate-400 font-normal">
                                {isReadOnlyMode
                                    ? "Informasi produk dikontrol oleh kebijakan Toko Pusat (mode hanya lihat)"
                                    : editingProduct
                                        ? "Perbarui spesifikasi, penetapan harga, dan stok cabang"
                                        : duplicateProduct
                                            ? "Data disalin dari produk sebelumnya. Masukkan barcode dan sesuaikan spesifikasi bila perlu."
                                            : "Lengkapi spesifikasi produk untuk didistribusikan ke toko"}
                            </p>
                        </div>
                    </div>
                }
                headerRight={
                    activeBarcode ? (
                        <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => setBarcodeModalOpen(true)}
                            className="h-7 px-2.5 text-xs font-semibold rounded-lg border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100 hover:border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 gap-1.5 cursor-pointer shadow-2xs mr-1"
                            title="Lihat & Unduh Barcode Produk"
                        >
                            <IconBarcode size={14} />
                            <span>Barcode</span>
                        </Button>
                    ) : undefined
                }
                className="sm:max-w-5xl md:h-[680px] lg:h-[720px] max-h-[92dvh] flex flex-col"
                scrollable={false}
            >
                <FormProvider {...methods}>
                    <form
                        onSubmit={handleSubmit(onSubmit, onError)}
                        className="flex-1 min-h-0 flex flex-col justify-between pt-2 overflow-hidden gap-3"
                    >
                        {infoMessage && (
                            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs font-medium flex items-center gap-2 shrink-0">
                                <IconInfoCircle size={15} className="text-amber-600 shrink-0" />
                                <span><strong>Info:</strong> {infoMessage}</span>
                            </div>
                        )}

                        {isReadOnlyMode && (
                            <div className="p-2.5 bg-purple-50/90 border border-purple-200/80 rounded-xl flex items-center gap-2 text-purple-900 text-xs shrink-0">
                                <IconShieldCheck size={16} className="text-purple-600 shrink-0" />
                                <span>
                                    <strong>Mode Pratinjau:</strong> Perubahan data dan harga produk dinonaktifkan oleh kebijakan Toko Pusat.
                                </span>
                            </div>
                        )}

                        {/* ── 3-Column 3-5-4 Harmonic Bento Grid Layout ── */}
                        <div
                            id="product-form-scrollable"
                            className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch flex-1 min-h-0 max-md:overflow-y-auto max-md:pr-1"
                        >
                            {/* Kolom 1: Foto Produk & Live Preview (Compact - 3 cols) */}
                            <div id="product-form-media-column" className="md:col-span-3 flex flex-col min-h-0 md:h-full">
                                <ProductMediaColumn
                                    productType={productType}
                                    disabled={isPending || (isEditing && !canEditMasterData)}
                                    initialImageUrl={initialImageUrl}
                                    profitPerUnit={profitPerUnit}
                                    margin={margin}
                                />
                            </div>

                            {/* Kolom 2: Identitas, FormSelect Tipe Produk, & Klasifikasi (Ekstra Luas - 5 cols) */}
                            <div id="product-form-identity-column" className="md:col-span-5 flex flex-col min-h-0 md:h-full">
                                <ProductIdentityColumn
                                    onProductTypeChange={handleProductTypeChange}
                                    disabled={isPending}
                                    canEditMasterData={canEditMasterData}
                                    isEditing={isEditing}
                                    categorySelectProps={categorySelectProps}
                                    brandSelectProps={brandSelectProps}
                                    unitSelectProps={unitSelectProps}
                                />
                            </div>

                            {/* Kolom 3: Harga, Stok Qty, & Grosir (Nyaman & Pas - 4 cols) */}
                            <div id="product-form-pricing-column" className="md:col-span-4 flex flex-col min-h-0 md:h-full">
                                <ProductPricingColumn
                                    productType={productType}
                                    isGrosir={isGrosir}
                                    disabled={isPending}
                                    isCentralStore={isCentralStore}
                                    isEditing={isEditing}
                                    canEditPrice={isEditing ? canEditProductPrice : true}
                                    onHargaBeliChange={handleHargaBeliChange}
                                    onHargaChange={handleHargaChange}
                                    onMarginChange={handleMarginChange}
                                    onHargaGrosirChange={handleHargaGrosirChange}
                                    onMinQtyGrosirChange={handleMinQtyGrosirChange}
                                    onHargaGrosirTotalChange={handleHargaGrosirTotalChange}
                                />
                            </div>
                        </div>

                        {/* ── Dialog Footer Actions ── */}
                        <div className="pt-2.5 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800 shrink-0">
                            {isReadOnlyMode ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => onOpenChange(false)}
                                    className="h-9 px-5 text-xs font-bold rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                                >
                                    Tutup
                                </Button>
                            ) : (
                                <>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => onOpenChange(false)}
                                        disabled={isPending}
                                        className="h-9 px-4 text-xs font-bold rounded-xl border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                                    >
                                        Batal
                                    </Button>
                                    <Button
                                        id="btn-submit-product-form"
                                        type="submit"
                                        disabled={isPending}
                                        className="h-9 px-5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 cursor-pointer shadow-md shadow-emerald-600/20"
                                    >
                                        {isPending ? (
                                            <>
                                                <IconLoader2 size={15} className="animate-spin" />
                                                <span>Menyimpan...</span>
                                            </>
                                        ) : (
                                            <>
                                                <IconCheck size={15} />
                                                <span>{editingProduct ? "Simpan Perubahan" : "Simpan Produk"}</span>
                                            </>
                                        )}
                                    </Button>
                                </>
                            )}
                        </div>
                    </form>
                </FormProvider>
            </BaseDialog>

            {/* Barcode Preview & Download Dialog */}
            {activeBarcode && (
                <ProductBarcodeDialog
                    open={barcodeModalOpen}
                    onOpenChange={setBarcodeModalOpen}
                    barcode={activeBarcode}
                    productName={activeProductName || "Produk"}
                    price={activePrice}
                    categoryName={editingProduct?.category?.nama}
                />
            )}
        </>
    );
}
