"use client";

import { useEffect, useRef } from "react";
import { type FieldPath } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormNumberInput } from "@/components/forms/form-number-input";
import { FormInput } from "@/components/forms/form-input";
import { BarcodeInput } from "@/components/shared/barcode-input";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import type { Product } from "@/features/master/products/types";
import {
    IconAlertTriangle,
    IconExternalLink,
    IconLoader2,
    IconTrash,
} from "@tabler/icons-react";
import type {
    ProductionCreateInput,
    ProductionMaterialInput,
} from "../../schemas/production-schema";
import type { MaterialBreakdown } from "../../utils/production-calculator";

interface ProductionMaterialsSectionProps {
    productsMap: Record<string, Product>;
    fields: { id: string }[];
    watchedMaterials: ProductionMaterialInput[];
    materialBreakdowns: MaterialBreakdown[];
    totalBiayaBahan: number;
    onProductFound: (product: Product) => void;
    onRemoveItem: (index: number) => void;
    onSaveDraftAndBuyMaterial: () => void;
    isSavingDraftForReceiving?: boolean;
    disabled?: boolean;
    lastScannedUid: string | null;
    onClearScannedUid: () => void;
}

export function ProductionMaterialsSection({
    productsMap,
    fields,
    watchedMaterials,
    materialBreakdowns,
    totalBiayaBahan,
    onProductFound,
    onRemoveItem,
    onSaveDraftAndBuyMaterial,
    isSavingDraftForReceiving = false,
    disabled = false,
    lastScannedUid,
    onClearScannedUid,
}: ProductionMaterialsSectionProps) {
    const qtyInputRefs = useRef<Map<string, HTMLInputElement>>(new Map());

    useEffect(() => {
        if (lastScannedUid) {
            const timer = setTimeout(() => {
                const inputEl = qtyInputRefs.current.get(lastScannedUid);
                if (inputEl) {
                    inputEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
                    inputEl.focus({ preventScroll: true });
                    inputEl.select();
                }
                onClearScannedUid();
            }, 50);
            return () => clearTimeout(timer);
        }
    }, [lastScannedUid, onClearScannedUid]);

    return (
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
            {/* Header Card 2 */}
            <div className="px-4 py-3 bg-amber-50/80 border-b border-amber-200/60 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-amber-500 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                        2
                    </span>
                    <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                        Bahan Baku Terpakai
                    </h3>
                </div>
                <span className="text-xs sm:text-sm font-extrabold text-slate-900 font-mono shrink-0">
                    Subtotal {formatRupiah(totalBiayaBahan)}
                </span>
            </div>

            <div className="p-3.5 space-y-3">
                {/* Pencarian Bahan Baku */}
                <div>
                    <BarcodeInput
                        refocusOnFound={false}
                        autoFocusOnMount={false}
                        compact={true}
                        showScannerHint={false}
                        isRawMaterial={true}
                        isJasa={false}
                        onProductFound={onProductFound}
                        placeholder="Tambah bahan baku (nama / barcode)..."
                        disabled={disabled}
                    />
                </div>

                {/* Daftar Bahan Baku */}
                {fields.length === 0 ? (
                    <div className="py-8 px-4 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/40 space-y-1">
                        <p className="text-xs font-bold text-slate-700">
                            Belum ada bahan baku ditambahkan
                        </p>
                        <p className="text-[11px] text-slate-400">
                            Cari bahan baku atau komponen yang benar-benar dipakai pada batch produksi ini.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-2.5">
                        {fields.map((field, idx) => {
                            const item = watchedMaterials[idx];
                            const productUid = item?.product_uid;
                            const prod = productsMap[productUid];
                            const breakdown = materialBreakdowns[idx];
                            const unitLabel = prod?.unit?.simbol || prod?.satuan || "unit";
                            const stokTersedia = breakdown?.stokTersedia ?? Number(prod?.stok ?? 0);
                            const hargaSatuan = breakdown?.hargaSatuan ?? Number(item?.harga_satuan || 0);
                            const subtotal = breakdown?.subtotal ?? 0;
                            const isStokKurang = breakdown?.isStokKurang ?? false;

                            return (
                                <div
                                    key={field.id}
                                    className={`px-3 py-2.5 rounded-xl border space-y-2 transition-colors ${
                                        isStokKurang
                                            ? "bg-rose-50/40 border-rose-300"
                                            : "bg-white border-slate-200/90 shadow-2xs"
                                    }`}
                                >
                                    {/* Baris 1: Nama Bahan + Badge Stok (kiri) · Subtotal + Hapus (kanan) */}
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0 flex-1">
                                            <h4 className="text-[13px] font-bold text-slate-900 truncate">
                                                {prod?.nama || "Bahan Baku"}
                                            </h4>
                                            <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-md shrink-0 whitespace-nowrap">
                                                Stok {stokTersedia} {unitLabel}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <span className="text-[13px] font-extrabold text-slate-900 font-mono whitespace-nowrap">
                                                {formatRupiah(subtotal)}
                                            </span>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => onRemoveItem(idx)}
                                                disabled={disabled}
                                                className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer shrink-0"
                                                title="Hapus Bahan Baku"
                                            >
                                                <IconTrash size={14} />
                                            </Button>
                                        </div>
                                    </div>

                                    {/* Baris 2: Keterangan (kiri) · Qty + Harga Satuan sejajar kolom (kanan) */}
                                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                        <div className="flex-1 min-w-0">
                                            <FormInput<ProductionCreateInput>
                                                name={`materials.${idx}.keterangan` as FieldPath<ProductionCreateInput>}
                                                placeholder="Keterangan (opsional)..."
                                                disabled={disabled}
                                                className="h-8 text-[11px] md:text-[11px] px-2.5 rounded-lg bg-slate-50/80 border-slate-200/80 focus:bg-white"
                                            />
                                        </div>

                                        <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                                            <div className="relative w-[96px] shrink-0">
                                                <FormNumberInput<ProductionCreateInput>
                                                    name={`materials.${idx}.kuantitas` as FieldPath<ProductionCreateInput>}
                                                    placeholder="0"
                                                    disabled={disabled}
                                                    allowDecimal={true}
                                                    inputRef={(el) => {
                                                        if (el && productUid) {
                                                            qtyInputRefs.current.set(productUid, el);
                                                        }
                                                    }}
                                                    className={`h-8 text-xs md:text-xs font-bold bg-white text-right pr-9 pl-2 rounded-lg ${
                                                        isStokKurang
                                                            ? "border-rose-400 text-rose-700"
                                                            : "border-slate-200/90"
                                                    }`}
                                                />
                                                <span className="pointer-events-none absolute right-2.5 top-4 -translate-y-1/2 text-[11px] font-semibold text-slate-500">
                                                    {unitLabel}
                                                </span>
                                            </div>

                                            <span className="sm:w-[100px] text-right text-[11px] font-medium text-slate-500 font-mono whitespace-nowrap">
                                                {formatRupiah(hargaSatuan)}/{unitLabel}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Alert hanya jika stok bahan baku kurang */}
                                    {isStokKurang && (
                                        <div className="p-2 px-2.5 rounded-lg bg-rose-100/80 border border-rose-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-rose-800">
                                            <span className="flex items-center gap-1.5 font-semibold">
                                                <IconAlertTriangle size={14} className="shrink-0" />
                                                Stok kurang (tersedia {stokTersedia} {unitLabel})
                                            </span>
                                            <button
                                                type="button"
                                                onClick={onSaveDraftAndBuyMaterial}
                                                disabled={disabled || isSavingDraftForReceiving}
                                                className="font-bold underline hover:text-rose-950 cursor-pointer"
                                            >
                                                Simpan Draft &amp; Terima Stok ↗
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Utility Action + Subtotal Footer Card 2 */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-slate-500 font-medium">
                        Bahan baku bebas sesuai pemakaian aktual
                    </span>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onSaveDraftAndBuyMaterial}
                        disabled={disabled || isSavingDraftForReceiving}
                        className="h-9 px-3 rounded-xl border-amber-300 bg-amber-50/80 hover:bg-amber-100 text-amber-900 font-bold text-xs gap-1.5 shrink-0 cursor-pointer w-full sm:w-auto"
                    >
                        {isSavingDraftForReceiving ? (
                            <IconLoader2 size={14} className="animate-spin" />
                        ) : (
                            <IconExternalLink size={14} />
                        )}
                        <span>Stok kurang? Buka Penerimaan Barang</span>
                    </Button>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700">Subtotal Biaya Bahan Baku</span>
                    <span className="text-sm font-extrabold text-slate-900 font-mono">
                        {formatRupiah(totalBiayaBahan)}
                    </span>
                </div>
            </div>
        </div>
    );
}
