"use client";

import type { FieldPath } from "react-hook-form";
import { FormNumberStepperInput } from "@/components/forms/form-number-stepper-input";
import { Scrollable } from "@/components/ui/scrollable";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { formatDosisKalkulasi } from "../../utils/pharmacy-calc";
import { IconBottle, IconPill, IconTrash } from "@tabler/icons-react";
import type { TemplateFormValues, TemplateIngredientFormItem } from "../../hooks/use-template-form";

interface TemplateCreateIngredientTableProps {
    ingredients: TemplateIngredientFormItem[];
    onUpdateQty: (index: number, kuantitas: number) => void;
    onUpdateDosis?: (index: number, dosis: string) => void;
    onRemove: (index: number) => void;
}

export function TemplateCreateIngredientTable({
    ingredients,
    onUpdateQty,
    onRemove,
}: TemplateCreateIngredientTableProps) {
    return (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs flex flex-col min-h-0 flex-1 overflow-hidden">
            {/* Header Title */}
            <div className="p-3 sm:p-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 shrink-0">
                <div className="w-6 h-6 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center shrink-0">
                    <IconBottle size={15} />
                </div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                    Bahan Formula ({ingredients.length})
                </h3>
            </div>

            {/* Ingredient Cards Workspace */}
            <Scrollable className="flex-1 min-h-0">
                <div className="p-3 space-y-2">
                    {ingredients.length === 0 ? (
                        <div className="py-8 text-center">
                            <div className="flex flex-col items-center justify-center gap-2">
                                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                                    <IconPill size={20} />
                                </div>
                                <div className="space-y-0.5">
                                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                        Belum Ada Bahan
                                    </p>
                                    <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                                        Scan barcode atau cari obat di atas untuk menambah bahan.
                                    </p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        ingredients.map((item, idx) => {
                            const calculatedDosis = formatDosisKalkulasi(item.kuantitas, 1, item.satuan);

                            return (
                                <div
                                    key={item.product_uid}
                                    className="bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/90 dark:border-slate-700/70 rounded-xl p-2.5 sm:p-3 shadow-2xs hover:border-emerald-300 dark:hover:border-emerald-700/60 transition-colors space-y-2"
                                >
                                    {/* Top Row: Nama Obat, Harga/Satuan, Takaran Pill & Tombol Hapus */}
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-start gap-2 min-w-0 flex-1">
                                            <div className="w-7 h-7 rounded-lg bg-emerald-100/70 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
                                                <IconPill size={14} />
                                            </div>
                                            <div className="min-w-0 flex-1 space-y-0.5">
                                                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                                                    {item.nama_produk}
                                                </h4>
                                                <div className="flex items-center gap-1.5 flex-wrap text-[10px] text-slate-500 font-mono">
                                                    <span>
                                                        {formatRupiah(item.harga || 0)}/{item.satuan || "item"}
                                                    </span>
                                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 font-bold leading-none">
                                                        Takaran: {calculatedDosis}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => onRemove(idx)}
                                            title="Hapus bahan"
                                            aria-label={`Hapus ${item.nama_produk}`}
                                            className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors cursor-pointer shrink-0"
                                        >
                                            <IconTrash size={15} />
                                        </button>
                                    </div>

                                    {/* Bottom Row: Stepper + Subtotal */}
                                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                                        <div className="flex items-center gap-1.5">
                                            <FormNumberStepperInput<TemplateFormValues>
                                                name={`ingredients.${idx}.kuantitas` as FieldPath<TemplateFormValues>}
                                                min={0.01}
                                                step={1}
                                                allowDecimal={true}
                                                size="sm"
                                                onValueChange={(val) => {
                                                    onUpdateQty(idx, val ?? 1);
                                                }}
                                            />
                                            {item.satuan && (
                                                <span className="text-[10px] text-slate-400 font-mono shrink-0">
                                                    {item.satuan}
                                                </span>
                                            )}
                                        </div>

                                        <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100 font-mono tabular-nums shrink-0">
                                            {formatRupiah(item.subtotal ?? (item.harga || 0) * item.kuantitas)}
                                        </span>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </Scrollable>
        </div>
    );
}
