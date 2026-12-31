"use client";

import { FormNominalInput } from "@/components/forms/form-nominal-input";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { IconCalculator } from "@tabler/icons-react";
import type { TemplateFormValues } from "../../hooks/use-template-form";
import { useFormContext, useWatch } from "react-hook-form";

interface TemplateCreateFeesPanelProps {
    subtotalIngredients: number;
    totalEstimasi: number;
}

export function TemplateCreateFeesPanel({
    subtotalIngredients,
    totalEstimasi,
}: TemplateCreateFeesPanelProps) {
    const { setValue, control } = useFormContext<TemplateFormValues>();

    const currentTuslah = useWatch({ control, name: "tuslah_fee" });
    const currentEmbalase = useWatch({ control, name: "embalase_fee" });

    const TUSLAH_PRESETS = [0, 2500, 5000];
    const EMBALASE_PRESETS = [0, 1000, 2000];
    const tuslahValue = Number(currentTuslah) || 0;
    const embalaseValue = Number(currentEmbalase) || 0;

    return (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-3.5 shadow-2xs space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                <div className="w-6 h-6 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center shrink-0">
                    <IconCalculator size={15} />
                </div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                    2. Biaya & Estimasi
                </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2 gap-3">
                <div className="space-y-1.5 min-w-0">
                    <FormNominalInput<TemplateFormValues>
                        name="tuslah_fee"
                        label="Tuslah (Jasa)"
                        placeholder="5.000"
                    />
                    <div className="flex items-center flex-wrap gap-1.5">
                        {TUSLAH_PRESETS.map((fee) => {
                            const isActive = tuslahValue === fee;
                            return (
                                <button
                                    key={fee}
                                    type="button"
                                    onClick={() => setValue("tuslah_fee", fee, { shouldValidate: true })}
                                    className={`h-7 px-2 text-[10px] rounded-md transition-colors cursor-pointer border whitespace-nowrap ${
                                        isActive
                                            ? "bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300 border-amber-300 font-bold"
                                            : "bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 border-slate-200/80 hover:bg-slate-100"
                                    }`}
                                >
                                    {fee === 0 ? "Gratis" : fee.toLocaleString("id-ID")}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="space-y-1.5 min-w-0">
                    <FormNominalInput<TemplateFormValues>
                        name="embalase_fee"
                        label="Embalase (Wadah)"
                        placeholder="2.000"
                    />
                    <div className="flex items-center flex-wrap gap-1.5">
                        {EMBALASE_PRESETS.map((fee) => {
                            const isActive = embalaseValue === fee;
                            return (
                                <button
                                    key={fee}
                                    type="button"
                                    onClick={() => setValue("embalase_fee", fee, { shouldValidate: true })}
                                    className={`h-7 px-2 text-[10px] rounded-md transition-colors cursor-pointer border whitespace-nowrap ${
                                        isActive
                                            ? "bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300 border-amber-300 font-bold"
                                            : "bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 border-slate-200/80 hover:bg-slate-100"
                                    }`}
                                >
                                    {fee === 0 ? "Gratis" : fee.toLocaleString("id-ID")}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Compact Price Breakdown Summary */}
            <div className="bg-slate-50/80 dark:bg-slate-800/50 rounded-xl p-2.5 space-y-1.5 border border-slate-200/80 dark:border-slate-800">
                <div className="flex justify-between items-center text-xs text-slate-600 dark:text-slate-400">
                    <span>Bahan</span>
                    <span className="font-bold tabular-nums font-mono">{formatRupiah(subtotalIngredients)}</span>
                </div>
                <div className="flex justify-between items-center text-xs text-slate-600 dark:text-slate-400">
                    <span>Tuslah & Embalase</span>
                    <span className="font-bold tabular-nums font-mono">{formatRupiah(tuslahValue + embalaseValue)}</span>
                </div>
                <div className="pt-1.5 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                        Total Estimasi
                    </span>
                    <span className="text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums font-mono">
                        {formatRupiah(totalEstimasi)}
                    </span>
                </div>
            </div>
        </div>
    );
}
