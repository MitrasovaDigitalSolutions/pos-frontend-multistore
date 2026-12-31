"use client";

import { FormNominalInput } from "@/components/forms/form-nominal-input";
import { FormNumberInput } from "@/components/forms/form-number-input";
import { FormSwitch } from "@/components/forms/form-switch";
import { Show } from "@/components/ui/show";
import { Badge } from "@/components/ui/badge";
import { BaseDialog } from "@/components/ui/base-dialog";
import { Button } from "@/components/ui/button";
import { ProductBarcodeDialog } from "@/components/shared/product-barcode-dialog";
import { getImageUrl } from "@/lib/utils";
import { useActiveStoreStore } from "@/stores/active-store-store";
import { useHasManufacturingLicense } from "@/stores/license-store";
import { useIsCentralStore } from "@/hooks/use-active-store";
import { useBranchPolicy } from "@/hooks/use-branch-policy";
import {
    IconActivity,
    IconBarcode,
    IconCheck,
    IconLoader2,
    IconLock,
    IconPackage,
    IconShieldCheck,
    IconTag,
    IconTrendingUp,
} from "@tabler/icons-react";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { useEffect, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useUpdateProductStore } from "../api/product-store-api";
import { useToggleProductStatus } from "../api/products-api";
import type { Product } from "../types";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { ProductAdjustmentDialog } from "./product-adjustment-dialog";

interface StoreProductEditDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    product: Product | null;
}

interface StoreProductEditFormValues {
    harga_jual: number | null;
    harga_beli: number | null;
    harga_grosir: number | null;
    min_qty_grosir: number | null;
    harga_grosir_total: number | null;
    is_grosir?: boolean;
    margin: number | null;
    stok: number;
    is_active?: boolean;
}

export function StoreProductEditDialog({
    open,
    onOpenChange,
    product,
}: StoreProductEditDialogProps) {
    const activeStoreUid = useActiveStoreStore((s) => s.activeStoreUid);
    const hasManufacturingLicense = useHasManufacturingLicense();
    const updateProductStore = useUpdateProductStore();
    const isCentralStore = useIsCentralStore();
    const canEditProductPrice = useBranchPolicy("branch_can_edit_product_price");
    const canEditMasterData = useBranchPolicy("branch_can_edit_master_data");
    const canManualAdjustment = useBranchPolicy("branch_can_manual_stock_adjustment");
    const canEditAny = isCentralStore || canEditProductPrice || canEditMasterData;
    const isReadOnlyMode = !canEditAny;
    const isPriceDisabled = updateProductStore.isPending || !canEditProductPrice;
    const isStatusDisabled = updateProductStore.isPending || (!isCentralStore && !canEditMasterData);
    const [barcodeModalOpen, setBarcodeModalOpen] = useState(false);
    const [isAdjustmentOpen, setIsAdjustmentOpen] = useState(false);

    const methods = useForm<StoreProductEditFormValues>({
        defaultValues: {
            harga_jual: null,
            harga_beli: null,
            harga_grosir: null,
            min_qty_grosir: null,
            harga_grosir_total: null,
            is_grosir: false,
            margin: null,
            stok: 0,
            is_active: true,
        },
    });

    const toggleStatus = useToggleProductStatus();

    const { handleSubmit, reset, control, setValue } = methods;

    useEffect(() => {
        if (open && product) {
            const activeStore = product.product_stores?.find(s => s.store_uid === activeStoreUid) || product.product_stores?.[0];
            const rawHGrosir = product.harga_grosir ?? activeStore?.harga_grosir ?? null;
            const rawMinQty = product.min_qty_grosir ?? activeStore?.min_qty_grosir ?? null;
            const hGrosir = rawHGrosir !== null && rawHGrosir !== undefined ? Number(rawHGrosir) : null;
            const minQty = rawMinQty !== null && rawMinQty !== undefined ? Number(rawMinQty) : null;
            const hGrosirTotal = (hGrosir && minQty) ? Math.round(hGrosir * minQty) : null;
            const isGrosirFlag = product.is_grosir ?? activeStore?.is_grosir ?? false;

            reset({
                harga_jual: product.harga ?? activeStore?.harga_jual ?? null,
                harga_beli: product.harga_beli ?? activeStore?.harga_beli ?? null,
                harga_grosir: hGrosir,
                min_qty_grosir: minQty,
                harga_grosir_total: hGrosirTotal,
                is_grosir: Boolean(isGrosirFlag),
                margin: product.margin ?? activeStore?.margin ?? null,
                stok: product.stok ?? activeStore?.stok ?? 0,
                is_active: product.status !== "inactive",
            });
        }
    }, [open, product, activeStoreUid, reset]);

    // Automatic margin calculation using useWatch
    const watchHargaBeli = useWatch({ control, name: "harga_beli" });
    const watchHargaJual = useWatch({ control, name: "harga_jual" });
    const watchMargin = useWatch({ control, name: "margin" });
    const watchIsGrosir = useWatch({ control, name: "is_grosir" });
    const watchHargaGrosir = useWatch({ control, name: "harga_grosir" });
    const watchMinQtyGrosir = useWatch({ control, name: "min_qty_grosir" });
    const watchHargaGrosirTotal = useWatch({ control, name: "harga_grosir_total" });
    const watchIsActive = useWatch({ control, name: "is_active" });

    useEffect(() => {
        const activeId = document.activeElement?.id;
        if (activeId === "harga_beli" || activeId === "harga_jual") {
            const hBeli = Number(watchHargaBeli) || 0;
            const hJual = Number(watchHargaJual) || 0;
            if (hBeli > 0) {
                const calculatedMargin = ((hJual - hBeli) / hBeli) * 100;
                setValue("margin", Math.round(calculatedMargin * 100) / 100);
            }
        }
    }, [watchHargaBeli, watchHargaJual, setValue]);

    useEffect(() => {
        const activeId = document.activeElement?.id;
        if (activeId === "margin") {
            const hBeli = Number(watchHargaBeli) || 0;
            const mVal = Number(watchMargin) || 0;
            if (hBeli > 0) {
                const calculatedJual = hBeli + (hBeli * (mVal / 100));
                setValue("harga_jual", Math.round(calculatedJual));
            }
        }
    }, [watchMargin, watchHargaBeli, setValue]);

    // Auto calculate unit wholesale price & total wholesale price
    useEffect(() => {
        const activeId = document.activeElement?.id;
        if (activeId === "harga_grosir" || activeId === "min_qty_grosir") {
            const unitPrice = Number(watchHargaGrosir) || 0;
            const minQty = Number(watchMinQtyGrosir) || 0;
            if (unitPrice > 0 && minQty > 0) {
                setValue("harga_grosir_total", Math.round(unitPrice * minQty));
            } else {
                setValue("harga_grosir_total", null);
            }
        }
    }, [watchHargaGrosir, watchMinQtyGrosir, setValue]);

    useEffect(() => {
        const activeId = document.activeElement?.id;
        if (activeId === "harga_grosir_total") {
            const totalPrice = Number(watchHargaGrosirTotal) || 0;
            const minQty = Number(watchMinQtyGrosir) || 0;
            if (totalPrice > 0 && minQty > 0) {
                setValue("harga_grosir", Math.round(totalPrice / minQty));
            } else {
                setValue("harga_grosir", null);
            }
        }
    }, [watchHargaGrosirTotal, watchMinQtyGrosir, setValue]);

    const onSubmit = (data: StoreProductEditFormValues) => {
        if (!product) return;
        if (!activeStoreUid) {
            toast.error("Toko aktif tidak ditemukan.");
            return;
        }

        const isGrosir = Boolean(data.is_grosir);
        const targetStatus: "active" | "inactive" = data.is_active !== false ? "active" : "inactive";
        const statusChanged = product.status !== targetStatus;

        if (!canEditProductPrice && !isCentralStore) {
            if (statusChanged && product.status !== "archived") {
                toggleStatus.mutate(
                    { uid: product.uid, status: targetStatus },
                    {
                        onSuccess: () => {
                            toast.success(`Status "${product.nama}" berhasil diperbarui!`);
                            onOpenChange(false);
                        },
                        onError: (err) => {
                            toast.error(err.message || "Gagal memperbarui status produk.");
                        },
                    }
                );
                return;
            }
            onOpenChange(false);
            return;
        }

        if (!product.is_raw_material && canEditProductPrice && (!data.harga_jual || Number(data.harga_jual) <= 0)) {
            const errorMessage = "Harga jual wajib diisi dan harus lebih dari 0";
            methods.setError("harga_jual", { type: "manual", message: errorMessage });
            toast.error(errorMessage);
            return;
        }

        if (canEditProductPrice && isGrosir && !product.is_raw_material && !product.is_jasa) {
            if (!Number.isFinite(Number(data.min_qty_grosir)) || Number(data.min_qty_grosir) < 2) {
                const errorMessage = "Minimal qty grosir harus minimal 2";
                methods.setError("min_qty_grosir", { type: "manual", message: errorMessage });
                toast.error(errorMessage);
                return;
            }
            if (!Number.isFinite(Number(data.harga_grosir)) || Number(data.harga_grosir) <= 0) {
                const errorMessage = "Harga grosir wajib diisi dan harus lebih dari 0";
                methods.setError("harga_grosir", { type: "manual", message: errorMessage });
                toast.error(errorMessage);
                return;
            }
        }

        updateProductStore.mutate(
            {
                productUid: product.uid,
                storeUid: activeStoreUid,
                harga_jual: data.harga_jual ?? undefined,
                harga_beli: data.harga_beli ?? undefined,
                harga_grosir: isGrosir ? (data.harga_grosir ?? undefined) : undefined,
                min_qty_grosir: isGrosir ? (data.min_qty_grosir ?? undefined) : undefined,
                is_grosir: isGrosir,
                margin: data.margin ?? undefined,
            },
            {
                onSuccess: async () => {
                    if (statusChanged && product.status !== "archived") {
                        try {
                            await toggleStatus.mutateAsync({ uid: product.uid, status: targetStatus });
                        } catch {
                            // Handled by toggleStatus or fallback
                        }
                    }
                    toast.success(`Produk "${product.nama}" berhasil diperbarui!`);
                    onOpenChange(false);
                },
                onError: (err) => {
                    toast.error(err.message || "Gagal memperbarui harga produk.");
                },
            }
        );
    };

    const imageUrl = getImageUrl(product?.image_url || product?.image_path);
    const profitPerUnit = (Number(watchHargaJual) || 0) - (Number(watchHargaBeli) || 0);

    return (
        <BaseDialog
            open={open}
            onOpenChange={onOpenChange}
            title={
                <div className="flex items-center gap-2">
                    <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                        <IconTag size={18} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h4 className="text-sm font-bold text-slate-900 leading-tight">
                                {isReadOnlyMode ? "Detail Produk Toko (Hanya Lihat)" : "Edit Harga Produk Toko"}
                            </h4>
                            {isReadOnlyMode && (
                                <Badge variant="secondary" className="text-[9px] px-1.5 py-0 font-bold">
                                    Hanya Lihat
                                </Badge>
                            )}
                        </div>
                        <p className="text-[11px] text-slate-400 font-medium">
                            {isReadOnlyMode
                                ? "Informasi produk dikontrol oleh kebijakan Toko Pusat (mode hanya lihat)"
                                : "Penyesuaian harga jual, harga beli, & margin cabang"}
                        </p>
                    </div>
                </div>
            }
            headerRight={
                product?.barcode ? (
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
            className="sm:max-w-4xl"
        >
            <FormProvider {...methods}>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                    {/* 2-Column Grid Layout */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Column 1: Product Summary & Profit Preview */}
                        <div className="space-y-3 flex flex-col justify-between">
                            {product && (
                                <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3 space-y-2.5">
                                    <div className="flex items-start gap-3">
                                        {imageUrl ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                                src={imageUrl}
                                                alt={product.nama}
                                                className="w-12 h-12 object-cover rounded-xl border border-slate-200 shrink-0 shadow-xs"
                                            />
                                        ) : (
                                            <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 shrink-0 shadow-xs">
                                                <IconPackage size={22} />
                                            </div>
                                        )}
                                        <div className="flex-1 min-w-0 space-y-1.5">
                                            {/* Baris 1: Tipe Produk + Barcode + Stok (Presisi & Pas di Tengah) */}
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                {product.is_jasa && (
                                                    <Badge variant="info" className="h-5 px-2.5 py-0 text-[10px] font-bold leading-none inline-flex items-center justify-center">
                                                        <span className="translate-y-px">Jasa</span>
                                                    </Badge>
                                                )}
                                                {hasManufacturingLicense && product.is_raw_material && (
                                                    <Badge variant="warning" className="h-5 px-2.5 py-0 text-[10px] font-bold leading-none inline-flex items-center justify-center">
                                                        <span className="translate-y-px">Bahan Baku</span>
                                                    </Badge>
                                                )}
                                                {!product.is_jasa && !(hasManufacturingLicense && product.is_raw_material) && (
                                                    <Badge variant="secondary" className="h-5 px-2.5 py-0 text-[10px] font-bold leading-none inline-flex items-center justify-center">
                                                        <span className="translate-y-px">Barang Jadi</span>
                                                    </Badge>
                                                )}

                                                {product.barcode && (
                                                    <Badge
                                                        variant="outline"
                                                        onClick={() => setBarcodeModalOpen(true)}
                                                        className="h-5 px-2.5 py-0 bg-white border-slate-200 text-slate-700 font-mono font-bold text-[10px] gap-1.5 shadow-2xs leading-none inline-flex items-center justify-center hover:border-emerald-500 hover:text-emerald-700 cursor-pointer transition-colors"
                                                        title="Klik untuk pratinjau & unduh barcode"
                                                    >
                                                        <IconBarcode size={12} className="text-slate-400 shrink-0" />
                                                        <span className="translate-y-px">{product.barcode}</span>
                                                    </Badge>
                                                )}

                                                {!product.is_jasa && (() => {
                                                    const unitLabel = product.unit?.simbol || product.satuan || "";
                                                    const stockText = `Stok: ${product.stok}${unitLabel ? ` ${unitLabel}` : ""}`;
                                                    const zeroStockText = `Stok: 0${unitLabel ? ` ${unitLabel}` : ""}`;
                                                    return product.stok > 10 ? (
                                                        <Badge variant="success" className="h-5 px-2.5 py-0 text-[10px] font-bold leading-none inline-flex items-center justify-center">
                                                            <span className="translate-y-px">{stockText}</span>
                                                        </Badge>
                                                    ) : product.stok > 0 ? (
                                                        <Badge variant="warning" className="h-5 px-2.5 py-0 text-[10px] font-bold leading-none inline-flex items-center justify-center">
                                                            <span className="translate-y-px">{stockText}</span>
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="destructive" className="h-5 px-2.5 py-0 text-[10px] font-bold leading-none inline-flex items-center justify-center">
                                                            <span className="translate-y-px">{zeroStockText}</span>
                                                        </Badge>
                                                    );
                                                })()}
                                            </div>

                                            {/* Baris 2: Nama Produk */}
                                            <span className="font-bold text-xs text-slate-900 leading-tight block truncate">
                                                {product.nama}
                                            </span>

                                            {/* Baris 3 & 4: Kategori dan Brand (2 Baris) */}
                                            <div className="space-y-0.5 text-[11px] text-slate-500 pt-0.5">
                                                {product.category && (
                                                    <div className="truncate">
                                                        <span>Kategori: </span>
                                                        <strong className="text-slate-700 font-semibold">{product.category.nama}</strong>
                                                    </div>
                                                )}
                                                {(product.brand || product.merek) && (
                                                    <div className="truncate">
                                                        <span>Brand: </span>
                                                        <strong className="text-slate-700 font-semibold">{product.brand?.nama || product.merek}</strong>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Stock Info with Quick Adjustment Action */}
                                    <div className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            <IconPackage size={15} className="text-slate-500 shrink-0" />
                                            <span className="text-[11px] text-slate-600 truncate">
                                                Stok Toko: <strong className="font-bold text-slate-900 font-mono">{product.stok ?? 0} {product.unit?.simbol || product.satuan || ""}</strong>
                                            </span>
                                        </div>
                                        {canManualAdjustment ? (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() => setIsAdjustmentOpen(true)}
                                                className="h-7 px-2.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 hover:text-emerald-800 border-emerald-200/80 rounded-lg gap-1 shrink-0 cursor-pointer"
                                            >
                                                <IconActivity size={13} />
                                                <span>Adjustment Qty</span>
                                            </Button>
                                        ) : (
                                            <TooltipProvider delayDuration={150}>
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <span tabIndex={0} className="inline-block cursor-not-allowed">
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="outline"
                                                                disabled
                                                                className="h-7 px-2.5 text-[11px] font-bold text-slate-400 bg-slate-100 border-slate-200 rounded-lg gap-1 shrink-0 cursor-not-allowed opacity-75"
                                                            >
                                                                <IconLock size={12} />
                                                                <span>Adjustment Qty</span>
                                                            </Button>
                                                        </span>
                                                    </TooltipTrigger>
                                                    <TooltipContent side="top" className="max-w-xs text-xs">
                                                        Penyesuaian stok manual di cabang dinonaktifkan oleh kebijakan Toko Pusat.
                                                    </TooltipContent>
                                                </Tooltip>
                                            </TooltipProvider>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Interactive Profit Live Preview */}
                            <div
                                className={
                                    profitPerUnit < 0 && (Number(watchHargaJual) || 0) > 0
                                        ? "p-3 bg-rose-50/70 border border-rose-200/70 rounded-xl space-y-1 text-xs"
                                        : "p-3 bg-emerald-50/70 border border-emerald-200/70 rounded-xl space-y-1 text-xs"
                                }
                            >
                                <div
                                    className={
                                        profitPerUnit < 0 && (Number(watchHargaJual) || 0) > 0
                                            ? "flex items-center gap-1.5 text-rose-800 font-semibold text-[11px]"
                                            : "flex items-center gap-1.5 text-emerald-800 font-semibold text-[11px]"
                                    }
                                >
                                    <IconTrendingUp
                                        size={14}
                                        className={
                                            profitPerUnit < 0 && (Number(watchHargaJual) || 0) > 0
                                                ? "text-rose-600 shrink-0"
                                                : "text-emerald-600 shrink-0"
                                        }
                                    />
                                    <span>
                                        {profitPerUnit < 0 && (Number(watchHargaJual) || 0) > 0
                                            ? "Peringatan Rugi:"
                                            : "Estimasi Keuntungan Bersih:"}
                                    </span>
                                </div>
                                <div className="flex items-baseline justify-between pt-0.5">
                                    <span
                                        className={
                                            profitPerUnit < 0 && (Number(watchHargaJual) || 0) > 0
                                                ? "font-extrabold text-rose-900 text-base"
                                                : "font-extrabold text-emerald-900 text-base"
                                        }
                                    >
                                        {profitPerUnit < 0 && (Number(watchHargaJual) || 0) > 0
                                            ? formatRupiah(profitPerUnit)
                                            : formatRupiah(profitPerUnit > 0 ? profitPerUnit : 0)}
                                    </span>
                                    <span
                                        className={
                                            profitPerUnit < 0 && (Number(watchHargaJual) || 0) > 0
                                                ? "text-[10px] text-rose-700 font-bold bg-rose-100/80 px-1.5 py-0.5 rounded-md"
                                                : "text-[10px] text-emerald-700 font-bold bg-emerald-100/80 px-1.5 py-0.5 rounded-md"
                                        }
                                    >
                                        / unit ({watchMargin || 0}%)
                                    </span>
                                </div>
                                {profitPerUnit < 0 && (Number(watchHargaJual) || 0) > 0 && (
                                    <p className="text-[10px] font-semibold text-rose-700 pt-0.5">
                                        Harga jual di bawah harga beli
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Column 2: Financial & Wholesale Inputs */}
                        <div className="space-y-3">
                            {isReadOnlyMode ? (
                                <div className="p-3 bg-purple-50/80 border border-purple-200/80 rounded-xl flex items-start gap-2.5 text-purple-900 text-xs">
                                    <IconShieldCheck size={18} className="text-purple-600 shrink-0 mt-0.5" />
                                    <div className="leading-relaxed">
                                        <p className="font-bold text-xs text-purple-950">Mode Pratinjau (Hanya Lihat)</p>
                                        <p className="text-[11px] text-purple-700">
                                            Perubahan harga dan status produk di cabang dinonaktifkan oleh kebijakan Toko Pusat.
                                        </p>
                                    </div>
                                </div>
                            ) : !canEditProductPrice ? (
                                <div className="p-3 bg-purple-50/80 border border-purple-200/80 rounded-xl flex items-start gap-2.5 text-purple-900 text-xs">
                                    <IconShieldCheck size={18} className="text-purple-600 shrink-0 mt-0.5" />
                                    <div className="leading-relaxed">
                                        <p className="font-bold text-xs text-purple-950">Harga Dikontrol Kebijakan Pusat</p>
                                        <p className="text-[11px] text-purple-700">
                                            Toko cabang dilarang mengubah harga jual maupun harga beli produk secara manual. Perubahan harga dikontrol oleh kebijakan Toko Pusat.
                                        </p>
                                    </div>
                                </div>
                            ) : null}

                            <div id="store-edit-pricing-grid" className="grid grid-cols-3 gap-2">
                                <FormNominalInput<StoreProductEditFormValues>
                                    name="harga_beli"
                                    label="Harga Beli"
                                    placeholder="0"
                                    disabled={isPriceDisabled}
                                />
                                <FormNominalInput<StoreProductEditFormValues>
                                    name="harga_jual"
                                    label="Harga Jual *"
                                    placeholder="0"
                                    disabled={isPriceDisabled}
                                />
                                <FormNumberInput<StoreProductEditFormValues>
                                    name="margin"
                                    label="Margin (%)"
                                    placeholder="0"
                                    disabled={isPriceDisabled}
                                />
                            </div>

                            {/* Status Produk Switch (Aktif / Nonaktif) */}
                            <FormSwitch<StoreProductEditFormValues>
                                name="is_active"
                                label={watchIsActive !== false ? "Status Produk: Aktif" : "Status Produk: Nonaktif"}
                                description={
                                    !isCentralStore && !canEditMasterData
                                        ? "Pengubahan status produk di cabang dinonaktifkan oleh kebijakan Toko Pusat."
                                        : watchIsActive !== false
                                            ? "Produk aktif dan dapat diperjualbelikan di kasir."
                                            : "Produk dinonaktifkan sementara dari kasir cabang."
                                }
                                disabled={isStatusDisabled}
                            />

                            {/* Fitur Grosir */}
                            <div id="store-edit-grosir-switch">
                                <FormSwitch<StoreProductEditFormValues>
                                    name="is_grosir"
                                    label="Harga Grosir Toko"
                                    description={
                                        isPriceDisabled
                                            ? "Pengaturan harga grosir di cabang dinonaktifkan oleh kebijakan Toko Pusat."
                                            : "Aktifkan penentuan harga grosir khusus untuk toko ini."
                                    }
                                    disabled={isPriceDisabled}
                                />
                            </div>

                            <Show.When isTrue={Boolean(watchIsGrosir)}>
                                <div className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl space-y-2 animate-in fade-in-50 duration-200">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-bold text-slate-800">Konfigurasi Grosir</span>
                                        <span className="text-[9px] text-slate-400 font-medium">Auto-sync unit &amp; total</span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2">
                                        <FormNumberInput<StoreProductEditFormValues>
                                            name="min_qty_grosir"
                                            label="Min Qty"
                                            placeholder="Min Qty"
                                            disabled={isPriceDisabled}
                                        />
                                        <FormNominalInput<StoreProductEditFormValues>
                                            name="harga_grosir"
                                            label="Harga Unit"
                                            placeholder="0"
                                            disabled={isPriceDisabled}
                                        />
                                        <FormNominalInput<StoreProductEditFormValues>
                                            name="harga_grosir_total"
                                            label="Total Akumulasi"
                                            placeholder="0"
                                            disabled={isPriceDisabled}
                                        />
                                    </div>
                                </div>
                            </Show.When>
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                        {isReadOnlyMode ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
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
                                    size="sm"
                                    onClick={() => onOpenChange(false)}
                                    disabled={updateProductStore.isPending}
                                    className="h-9 px-4 text-xs font-bold rounded-xl border-slate-200"
                                >
                                    Batal
                                </Button>
                                <Button
                                    id="btn-submit-store-edit"
                                    type="submit"
                                    disabled={updateProductStore.isPending || toggleStatus.isPending}
                                    className="h-9 px-4 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 cursor-pointer"
                                >
                                    {updateProductStore.isPending || toggleStatus.isPending ? (
                                        <>
                                            <IconLoader2 size={16} className="animate-spin" />
                                            Menyimpan...
                                        </>
                                    ) : (
                                        <>
                                            <IconCheck size={16} />
                                            Simpan Perubahan
                                        </>
                                    )}
                                </Button>
                            </>
                        )}
                    </div>
                </form>
            </FormProvider>

            {/* Product Barcode Preview & Download Dialog */}
            {product?.barcode && (
                <ProductBarcodeDialog
                    open={barcodeModalOpen}
                    onOpenChange={setBarcodeModalOpen}
                    barcode={product.barcode}
                    productName={product.nama}
                    price={Number(watchHargaJual) || product.harga}
                    categoryName={product.category?.nama}
                />
            )}

            {/* Product Stock Adjustment Dialog */}
            <ProductAdjustmentDialog
                open={isAdjustmentOpen}
                onOpenChange={setIsAdjustmentOpen}
                product={product}
                onSuccess={() => {
                    onOpenChange(false);
                }}
            />
        </BaseDialog>
    );
}
