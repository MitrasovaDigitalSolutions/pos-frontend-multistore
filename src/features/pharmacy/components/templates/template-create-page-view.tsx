"use client";

import { useEffect } from "react";
import { IconArrowLeft, IconBottle, IconClipboardPlus, IconDeviceFloppy, IconX } from "@tabler/icons-react";
import { FormProvider } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { MedicineIngredientPicker } from "@/components/shared/medicine-ingredient-picker";
import { useTemplateForm } from "../../hooks/use-template-form";
import { TemplateCreateHeaderCard } from "./template-create-header-card";
import { TemplateCreateFeesPanel } from "./template-create-fees-panel";
import { TemplateCreateIngredientTable } from "./template-create-ingredient-table";

export function TemplateCreatePageView() {
    const {
        methods,
        ingredients,
        subtotalIngredients,
        totalEstimasi,
        isSaveDisabled,
        handleAddProduct,
        handleUpdateQty,
        handleUpdateDosis,
        handleRemove,
        onCancel,
        onSave,
        isPending,
    } = useTemplateForm();

    // Global keyboard shortcuts for rapid pharmacy data entry
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                if (!isSaveDisabled) {
                    onSave();
                }
            } else if (e.key === "Escape" && !e.defaultPrevented) {
                const target = e.target as HTMLElement | null;
                if (target?.closest('[role="dialog"], [role="listbox"], [data-radix-popper-content-wrapper]')) {
                    return;
                }
                e.preventDefault();
                onCancel();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isSaveDisabled, onSave, onCancel]);

    return (
        <FormProvider {...methods}>
            <div className="space-y-3 pb-28 sm:pb-12">
                {/* Header Row */}
                <div className="flex items-center gap-2.5 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl p-3 shadow-2xs">
                    <button
                        type="button"
                        onClick={onCancel}
                        title="Kembali (Esc)"
                        aria-label="Kembali ke Daftar Template"
                        className="h-9 w-9 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer border border-slate-200 dark:border-slate-700 shrink-0"
                    >
                        <IconArrowLeft size={16} />
                    </button>
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 flex items-center justify-center shrink-0">
                            <IconClipboardPlus size={17} />
                        </div>
                        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                            Tambah Template Racikan
                        </h2>
                    </div>
                </div>

                {/* Main 2-Column Responsive Workspace */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                    {/* Left Column: Template Information & Fees Breakdown (5 Cols) */}
                    <div className="lg:col-span-5 space-y-3 min-w-0">
                        <TemplateCreateHeaderCard />

                        <TemplateCreateFeesPanel
                            subtotalIngredients={subtotalIngredients}
                            totalEstimasi={totalEstimasi}
                        />
                    </div>

                    {/* Right Column: Barcode Medicine Scanner & Ingredients Cards (7 Cols) */}
                    <div className="lg:col-span-7 space-y-3 flex flex-col lg:min-h-[420px] min-w-0">
                        {/* Barcode Search at the top */}
                        <MedicineIngredientPicker
                            onSelectProduct={handleAddProduct}
                        />

                        {/* Ingredients Card List */}
                        <div className="flex-1 lg:min-h-[300px] flex flex-col">
                            <TemplateCreateIngredientTable
                                ingredients={ingredients}
                                onUpdateQty={handleUpdateQty}
                                onUpdateDosis={handleUpdateDosis}
                                onRemove={handleRemove}
                            />
                        </div>
                    </div>
                </div>

                {/* Sticky Bottom Action Bar */}
                <div className="sticky bottom-2 sm:bottom-0 z-30 mt-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-lg shadow-slate-900/10 p-3">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-4">
                        {/* Left: Compact Summary */}
                        <div className="flex items-center justify-between sm:justify-start gap-3">
                            <div className="flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 px-2.5 py-1 rounded-lg border border-emerald-200/80 dark:border-emerald-800/60 shrink-0">
                                <IconBottle size={14} className="shrink-0" />
                                <span className="text-[11px] font-bold">
                                    {ingredients.length} Bahan
                                </span>
                            </div>

                            <div className="flex items-center gap-1.5 text-xs">
                                <span className="hidden sm:inline text-[11px] text-slate-500">
                                    Bahan: <span className="font-semibold text-slate-700 dark:text-slate-300 font-mono">{formatRupiah(subtotalIngredients)}</span>
                                </span>
                                <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">|</span>
                                <span className="text-[11px] font-semibold text-slate-500">Total:</span>
                                <span className="text-sm sm:text-base font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                                    {formatRupiah(totalEstimasi)}
                                </span>
                            </div>
                        </div>

                        {/* Right: Actions */}
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={onCancel}
                                className="h-9 px-3.5 rounded-xl text-xs font-bold border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer flex-1 sm:flex-initial"
                            >
                                <IconX size={15} />
                                <span>Batal</span>
                            </Button>
                            <Button
                                type="button"
                                onClick={onSave}
                                disabled={isSaveDisabled}
                                className="h-9 px-4 sm:px-5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white shadow-md shadow-emerald-600/20 cursor-pointer flex items-center justify-center gap-1.5 flex-[2] sm:flex-initial"
                            >
                                <IconDeviceFloppy size={16} />
                                <span>{isPending ? "Menyimpan..." : "Simpan Template"}</span>
                                <kbd className="hidden lg:inline-block text-[9px] bg-emerald-700/80 px-1 py-0.5 rounded font-mono">
                                    Ctrl+Enter
                                </kbd>
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        </FormProvider>
    );
}
