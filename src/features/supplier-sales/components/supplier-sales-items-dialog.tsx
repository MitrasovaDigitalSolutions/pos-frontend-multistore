"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import { IconLoader2, IconPackage, IconTrash } from "@tabler/icons-react";
import { BaseDialog } from "@/components/ui/base-dialog";
import { Scrollable } from "@/components/ui/scrollable";
import { BarcodeInput } from "@/components/shared/barcode-input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { Product } from "@/features/master/products/types";
import {
    useAddSupplierSaleItem,
    useRemoveSupplierSaleItem,
    useSupplierSaleDetail,
    useUpdateSupplierSaleItem,
} from "../api/supplier-sales-api";
import type { SupplierSale } from "../types";
import { SaleItemPriceInput } from "./sale-item-price-input";

interface SupplierSaleItemsDialogProps {
    sale: SupplierSale | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function SupplierSaleItemsDialog({
    sale,
    open,
    onOpenChange,
}: SupplierSaleItemsDialogProps) {
    const addItem = useAddSupplierSaleItem();
    const updateItem = useUpdateSupplierSaleItem();
    const removeItem = useRemoveSupplierSaleItem();
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [productToRemove, setProductToRemove] = useState<string | null>(null);

    // Immediately show cached/selected sale items while syncing silently in the background
    const { data: liveDetail, isLoading } = useSupplierSaleDetail(sale?.uid ?? "", sale);
    const items = liveDetail?.items ?? sale?.items ?? [];
    const isSyncing = addItem.isPending || updateItem.isPending || removeItem.isPending;

    const handleProductFound = (product: Product) => {
        if (!sale) return;
        if (items.some((i) => i.product_uid === product.uid)) {
            toast.info("Produk sudah ada di sales.");
            return;
        }
        addItem.mutate(
            {
                uid: sale.uid,
                data: {
                    product_uid: product.uid,
                    harga_estimasi: product.harga_beli ?? 0,
                },
                optimisticProduct: {
                    uid: product.uid,
                    nama: product.nama,
                    barcode: product.barcode ?? null,
                    satuan: product.satuan ?? null,
                    harga_beli: product.harga_beli ?? null,
                },
            },
            {
                onSuccess: () => toast.success(`"${product.nama}" ditambahkan ke sales.`),
                onError: (err) => toast.error(err.message || "Gagal menambahkan produk."),
            }
        );
    };

    const handleUpdatePrice = useCallback(
        (productUid: string, newPrice: number) => {
            if (!sale) return;
            updateItem.mutate(
                {
                    uid: sale.uid,
                    productUid,
                    data: { product_uid: productUid, harga_estimasi: newPrice },
                },
                {
                    onError: (err) => toast.error(err.message || "Gagal memperbarui harga estimasi."),
                }
            );
        },
        [sale, updateItem]
    );

    const handleConfirmRemove = () => {
        if (!sale || !productToRemove) return;
        const targetUid = productToRemove;
        setIsConfirmOpen(false);
        setProductToRemove(null);

        removeItem.mutate(
            { uid: sale.uid, productUid: targetUid },
            {
                onSuccess: () => {
                    toast.success("Produk dihapus dari sales.");
                },
                onError: (err) => {
                    toast.error(err.message || "Gagal menghapus produk.");
                },
            }
        );
    };

    return (
        <>
            <BaseDialog
                open={open}
                onOpenChange={onOpenChange}
                title={
                    <div className="flex items-center gap-2 min-w-0">
                        <IconPackage size={20} className="text-emerald-500 shrink-0" />
                        <span className="truncate">Kelola Produk — {sale?.nama || ""}</span>
                    </div>
                }
                headerRight={
                    isSyncing ? (
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full shrink-0">
                            <IconLoader2 size={11} className="animate-spin" />
                            <span>Menyimpan...</span>
                        </span>
                    ) : undefined
                }
                className="w-[calc(100vw-1.5rem)] sm:w-full sm:max-w-2xl"
                scrollable
            >
                <div className="space-y-3 pt-1">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                            Cari / Scan Produk
                        </label>
                        <BarcodeInput
                            compact={true}
                            showScannerHint={false}
                            isJasa={false}
                            onProductFound={handleProductFound}
                            placeholder="Scan barcode SKU atau ketik nama produk..."
                        />
                        <p className="text-[10px] text-slate-400">
                            Perubahan disimpan otomatis di latar belakang tanpa memblokir input.
                        </p>
                    </div>

                    {isLoading && items.length === 0 ? (
                        <div className="space-y-2 p-3 border border-slate-100 rounded-xl bg-white">
                            {[1, 2, 3].map((i) => (
                                <div key={i} className="h-10 bg-slate-100 rounded-lg animate-pulse" />
                            ))}
                        </div>
                    ) : items.length > 0 ? (
                        <Scrollable className="max-h-[360px] rounded-xl border border-slate-100 bg-white">
                            {/* Mobile Stacked Cards */}
                            <div className="sm:hidden divide-y divide-slate-100">
                                {items.map((item) => (
                                    <div key={item.product_uid} className="p-3 space-y-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0 flex-1">
                                                <p className="font-bold text-slate-900 text-xs truncate">
                                                    {item.product?.nama || "Produk"}
                                                </p>
                                                {item.product?.barcode && (
                                                    <span className="font-mono text-[10px] text-slate-400">
                                                        {item.product.barcode}
                                                    </span>
                                                )}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setProductToRemove(item.product_uid);
                                                    setIsConfirmOpen(true);
                                                }}
                                                aria-label={`Hapus ${item.product?.nama || "produk"}`}
                                                className="h-9 w-9 flex items-center justify-center text-rose-500 hover:bg-rose-50 rounded-lg transition-colors border-none bg-transparent cursor-pointer shrink-0"
                                                title="Hapus produk dari sales"
                                            >
                                                <IconTrash size={15} />
                                            </button>
                                        </div>

                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider shrink-0">
                                                Harga Estimasi
                                            </span>
                                            <SaleItemPriceInput
                                                productUid={item.product_uid}
                                                value={item.harga_estimasi}
                                                onCommit={handleUpdatePrice}
                                                className="w-40"
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop Table */}
                            <div className="hidden sm:block">
                                <table className="w-full text-xs text-left">
                                    <thead className="bg-slate-50/90 border-b border-slate-100 font-bold text-slate-600 sticky top-0 z-10">
                                        <tr>
                                            <th className="px-3.5 py-2.5">Produk</th>
                                            <th className="px-3.5 py-2.5 text-right w-44">Harga Estimasi</th>
                                            <th className="px-3 py-2.5 text-center w-14">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 bg-white">
                                        {items.map((item) => (
                                            <tr key={item.product_uid} className="hover:bg-slate-50/50 transition-colors">
                                                <td className="px-3.5 py-2.5">
                                                    <div className="flex flex-col gap-0.5 min-w-0">
                                                        <span className="font-bold text-slate-900 text-xs truncate">
                                                            {item.product?.nama || "Produk"}
                                                        </span>
                                                        {item.product?.barcode && (
                                                            <span className="font-mono text-[10px] text-slate-400">
                                                                {item.product.barcode}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-3.5 py-2.5 text-right">
                                                    <div className="flex justify-end">
                                                        <SaleItemPriceInput
                                                            productUid={item.product_uid}
                                                            value={item.harga_estimasi}
                                                            onCommit={handleUpdatePrice}
                                                        />
                                                    </div>
                                                </td>
                                                <td className="px-3 py-2.5 text-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setProductToRemove(item.product_uid);
                                                            setIsConfirmOpen(true);
                                                        }}
                                                        aria-label={`Hapus ${item.product?.nama || "produk"}`}
                                                        className="h-8 w-8 inline-flex items-center justify-center text-rose-500 hover:bg-rose-50 rounded-lg transition-colors border-none bg-transparent cursor-pointer"
                                                        title="Hapus produk dari sales"
                                                    >
                                                        <IconTrash size={15} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </Scrollable>
                    ) : (
                        <div className="p-7 text-center bg-slate-50/50 border border-dashed border-slate-200 rounded-xl space-y-2">
                            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                                <IconPackage size={22} />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-slate-700">Belum Ada Produk</p>
                                <p className="text-[11px] text-slate-400 max-w-sm mx-auto mt-0.5">
                                    Gunakan kotak pencarian / scanner di atas untuk menambahkan produk ke sales.
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            </BaseDialog>

            <ConfirmDialog
                open={isConfirmOpen}
                onOpenChange={setIsConfirmOpen}
                title="Hapus Produk dari Sales"
                description="Apakah Anda yakin ingin menghapus produk ini dari sales?"
                confirmText="Ya, Hapus"
                cancelText="Batal"
                onConfirm={handleConfirmRemove}
                variant="danger"
            />
        </>
    );
}
