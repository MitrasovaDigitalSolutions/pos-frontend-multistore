"use client";

import { useEffect, useRef, useState } from "react";
import { useFormContext, type FieldPath } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormNumberInput } from "@/components/forms/form-number-input";
import { FormNominalInput } from "@/components/forms/form-nominal-input";
import { FormSwitch } from "@/components/forms/form-switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { BarcodeInput } from "@/components/shared/barcode-input";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import type { Product } from "@/features/master/products/types";
import { IconEdit, IconInfoCircle, IconPlus, IconTrash } from "@tabler/icons-react";
import type { ProductionCreateInput, ProductionOutputInput } from "../../schemas/production-schema";
import { PRODUCTION_POLICY_NOTES } from "../../constants/production-constants";
import type { OutputBreakdown } from "../../utils/production-calculator";
import { resolveProductSellPrice } from "../../utils/production-calculator";
import { ProductionSeriesDialog } from "./production-series-dialog";

interface ProductionOutputsSectionProps {
    productsMap: Record<string, Product>;
    fields: { id: string }[];
    watchedOutputs: ProductionOutputInput[];
    outputBreakdowns: OutputBreakdown[];
    totalQtyGood: number;
    totalQtyReject: number;
    onProductFound: (product: Product) => void;
    onAddSeriesProducts: (products: Product[]) => void;
    onRemoveItem: (index: number) => void;
    disabled?: boolean;
    lastScannedUid: string | null;
    onClearScannedUid: () => void;
}

export function ProductionOutputsSection({
    productsMap,
    fields,
    watchedOutputs,
    outputBreakdowns,
    totalQtyGood,
    totalQtyReject,
    onProductFound,
    onAddSeriesProducts,
    onRemoveItem,
    disabled = false,
    lastScannedUid,
    onClearScannedUid,
}: ProductionOutputsSectionProps) {
    const { setValue } = useFormContext<ProductionCreateInput>();
    const [isSeriesDialogOpen, setIsSeriesDialogOpen] = useState(false);
    const barcodeInputRef = useRef<HTMLInputElement>(null);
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

    const existingOutputUids = watchedOutputs.map((o) => o.product_uid).filter(Boolean);

    return (
        <>
            <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
                {/* Header Card 1 */}
                <div className="px-4 py-3 bg-emerald-50/80 border-b border-emerald-200/60 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                            1
                        </span>
                        <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                            Hasil Barang Jadi (Per Produk / SKU)
                        </h3>
                    </div>
                    <Badge
                        variant="outline"
                        className="bg-emerald-100/90 text-emerald-800 border-emerald-300/80 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full shrink-0"
                    >
                        {totalQtyGood} BAGUS · {totalQtyReject} REJECT
                    </Badge>
                </div>

                <div className="p-3.5 space-y-3">
                    {/* Pencarian SKU + Tambah per Seri */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <div className="flex-1 min-w-0">
                            <BarcodeInput
                                ref={barcodeInputRef}
                                refocusOnFound={false}
                                autoFocusOnMount={false}
                                compact={true}
                                showScannerHint={false}
                                isRawMaterial={false}
                                isJasa={false}
                                onProductFound={onProductFound}
                                placeholder="Cari / tambah produk jadi..."
                                disabled={disabled}
                            />
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsSeriesDialogOpen(true)}
                            disabled={disabled}
                            className="h-10 px-3.5 rounded-xl border-emerald-300 bg-emerald-50/70 hover:bg-emerald-100/80 text-emerald-800 font-bold text-xs gap-1.5 shrink-0 cursor-pointer"
                        >
                            <IconPlus size={14} />
                            <span>Tambah Banyak SKU</span>
                        </Button>
                    </div>

                    {/* Tabel Barang Jadi */}
                    {fields.length === 0 ? (
                        <div className="py-8 px-4 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/40 space-y-1">
                            <p className="text-xs font-bold text-slate-700">
                                Belum ada SKU barang jadi dipilih
                            </p>
                            <p className="text-[11px] text-slate-400">
                                Cari produk jadi atau klik <strong>+ Tambah Banyak SKU</strong> untuk memasukkan beberapa produk sekaligus.
                            </p>
                        </div>
                    ) : (
                        <div className="border border-slate-200/80 rounded-xl overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse min-w-[460px]">
                                    <thead className="bg-slate-50 border-b border-slate-200/80 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
                                        <tr>
                                            <th className="py-2 px-3">Produk Jadi (Per SKU / Varian)</th>
                                            <th className="py-2 px-2 text-center w-24">Bagus</th>
                                            <th className="py-2 px-2 text-center w-22">Reject</th>
                                            <th className="py-2 px-3 text-right w-28">Jual</th>
                                            <th className="py-2 px-2 w-9"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-xs">
                                        {fields.map((field, idx) => {
                                            const item = watchedOutputs[idx];
                                            const productUid = item?.product_uid;
                                            const prod = productsMap[productUid];
                                            const breakdown = outputBreakdowns[idx];
                                            const defaultSell = resolveProductSellPrice(prod);
                                            const effectiveSell = breakdown?.hargaJualBasis ?? defaultSell;
                                            const isUpdatingPrice = Boolean(
                                                item?.update_harga_jual && Number(item?.harga_jual_baru) > 0,
                                            );

                                            return (
                                                <tr key={field.id} className="hover:bg-emerald-50/20">
                                                    <td className="py-2 px-3">
                                                        <span className="font-semibold text-slate-900 block truncate max-w-[200px]" title={prod?.nama}>
                                                            {prod?.nama || "Produk Jadi"}
                                                        </span>
                                                        {prod?.barcode && (
                                                            <span className="text-[10px] text-slate-400 font-mono">
                                                                {prod.barcode}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="py-2 px-2">
                                                        <FormNumberInput<ProductionCreateInput>
                                                            name={`outputs.${idx}.kuantitas` as FieldPath<ProductionCreateInput>}
                                                            placeholder="0"
                                                            disabled={disabled}
                                                            allowDecimal={false}
                                                            inputRef={(el) => {
                                                                if (el && productUid) {
                                                                    qtyInputRefs.current.set(productUid, el);
                                                                }
                                                            }}
                                                            className="h-9 text-xs font-extrabold text-center rounded-lg"
                                                        />
                                                    </td>
                                                    <td className="py-2 px-2">
                                                        <FormNumberInput<ProductionCreateInput>
                                                            name={`outputs.${idx}.reject_kuantitas` as FieldPath<ProductionCreateInput>}
                                                            placeholder="0"
                                                            disabled={disabled}
                                                            allowDecimal={false}
                                                            className="h-9 text-xs font-bold text-center rounded-lg"
                                                        />
                                                    </td>
                                                    <td className="py-2 px-3 text-right">
                                                        <Popover>
                                                            <PopoverTrigger
                                                                disabled={disabled}
                                                                className="inline-flex items-center justify-end gap-1 font-mono font-bold text-slate-800 hover:text-emerald-700 cursor-pointer py-1 px-1.5 rounded-lg hover:bg-emerald-50/70 transition-colors"
                                                                title="Klik untuk ubah harga jual baru (opsional)"
                                                            >
                                                                <span className={isUpdatingPrice ? "text-emerald-700" : ""}>
                                                                    {formatRupiah(effectiveSell)}
                                                                </span>
                                                                <IconEdit size={12} className="text-slate-400" />
                                                            </PopoverTrigger>
                                                            <PopoverContent align="end" className="w-64 space-y-2.5">
                                                                <div className="space-y-1">
                                                                    <p className="text-xs font-bold text-slate-900">
                                                                        Update Harga Jual SKU (Opsional)
                                                                    </p>
                                                                    <p className="text-[10px] text-slate-500">
                                                                        Harga lama: <strong className="font-mono">{formatRupiah(defaultSell)}</strong>
                                                                    </p>
                                                                </div>
                                                                <FormSwitch<ProductionCreateInput>
                                                                    name={`outputs.${idx}.update_harga_jual` as FieldPath<ProductionCreateInput>}
                                                                    label="Perbarui harga jual produk"
                                                                    disabled={disabled}
                                                                />
                                                                {item?.update_harga_jual && (
                                                                    <FormNominalInput<ProductionCreateInput>
                                                                        name={`outputs.${idx}.harga_jual_baru` as FieldPath<ProductionCreateInput>}
                                                                        label="Harga Jual Baru (Rp)"
                                                                        placeholder={String(defaultSell)}
                                                                        disabled={disabled}
                                                                        className="h-9 text-xs font-mono text-right"
                                                                    />
                                                                )}
                                                                {!item?.update_harga_jual && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setValue(
                                                                                `outputs.${idx}.harga_jual_baru`,
                                                                                defaultSell,
                                                                                { shouldDirty: true },
                                                                            );
                                                                        }}
                                                                        className="hidden"
                                                                    />
                                                                )}
                                                            </PopoverContent>
                                                        </Popover>
                                                    </td>
                                                    <td className="py-2 px-1.5 text-center">
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => onRemoveItem(idx)}
                                                            disabled={disabled}
                                                            className="h-9 w-8 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                                                            title="Hapus SKU"
                                                        >
                                                            <IconTrash size={14} />
                                                        </Button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Footer ringkas Card 1 */}
                            <div className="px-3.5 py-2.5 bg-slate-50/90 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2">
                                    <span className="font-bold text-slate-800">
                                        Total: {totalQtyGood} unit bagus ({fields.length} produk/SKU)
                                    </span>
                                    <Badge
                                        variant="outline"
                                        className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] font-extrabold px-2 py-0"
                                    >
                                        STOK +
                                    </Badge>
                                </div>
                                <span className="text-[11px] font-semibold text-slate-500">
                                    Reject:{" "}
                                    <strong className={totalQtyReject > 0 ? "text-rose-600" : "text-slate-700"}>
                                        {totalQtyReject} unit
                                    </strong>{" "}
                                    (rugi terpisah)
                                </span>
                            </div>
                        </div>
                    )}

                    {/* Info Box Pencatatan Per Varian/SKU */}
                    <div className="p-2.5 px-3 bg-slate-50/90 border border-slate-200/80 rounded-xl flex items-start gap-2 text-[11px] text-slate-600 leading-snug">
                        <IconInfoCircle size={15} className="text-slate-400 shrink-0 mt-0.5" />
                        <div>
                            <strong className="text-slate-800 block">
                                Pencatatan Per Produk / Varian:
                            </strong>
                            <span>{PRODUCTION_POLICY_NOTES.skuModel}</span>
                        </div>
                    </div>
                </div>
            </div>

            <ProductionSeriesDialog
                open={isSeriesDialogOpen}
                onOpenChange={setIsSeriesDialogOpen}
                existingOutputUids={existingOutputUids}
                onConfirmAdd={onAddSeriesProducts}
            />
        </>
    );
}
