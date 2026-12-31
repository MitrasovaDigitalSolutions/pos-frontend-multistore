"use client";

import { FormInput } from "@/components/forms/form-input";
import { FormSelect } from "@/components/forms/form-select";
import { IconClipboardCheck } from "@tabler/icons-react";
import { useFormContext, useWatch } from "react-hook-form";
import {
    COMPOUNDED_TYPES,
    FREQUENT_SIGNA_PRESETS,
} from "../../constants/pharmacy-constants";
import type { TemplateFormValues } from "../../hooks/use-template-form";

export function TemplateCreateHeaderCard() {
    const { setValue, control } = useFormContext<TemplateFormValues>();

    const currentSigna = useWatch({ control, name: "aturan_pakai" });

    const selectOptions = COMPOUNDED_TYPES.map((t) => ({
        value: t.value,
        label: t.label,
    }));

    return (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-3.5 shadow-2xs space-y-2.5">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                <div className="w-6 h-6 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center shrink-0">
                    <IconClipboardCheck size={15} />
                </div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                    1. Info Template
                </h3>
            </div>

            <div className="space-y-2.5">
                <FormInput<TemplateFormValues>
                    name="nama_racikan"
                    label="Nama Template *"
                    placeholder="Contoh: Puyer Batuk Anak"
                />

                <FormSelect<TemplateFormValues>
                    name="jenis_racikan"
                    label="Bentuk Sediaan"
                    placeholder="Pilih bentuk sediaan"
                    options={selectOptions}
                />

                <div className="space-y-1.5">
                    <FormInput<TemplateFormValues>
                        name="aturan_pakai"
                        label="Aturan Pakai (Signa)"
                        placeholder="Contoh: 3x1 sesudah makan"
                    />

                    {/* Quick Signa Presets */}
                    <div className="flex flex-wrap gap-1.5">
                        {FREQUENT_SIGNA_PRESETS.slice(0, 3).map((preset) => {
                            const isActive = currentSigna === preset;
                            return (
                                <button
                                    key={preset}
                                    type="button"
                                    onClick={() => setValue("aturan_pakai", preset, { shouldValidate: true })}
                                    className={`h-7 text-[10px] px-2 rounded-md transition-colors cursor-pointer border whitespace-nowrap ${
                                        isActive
                                            ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border-emerald-300 font-bold"
                                            : "bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 border-slate-200/80 hover:bg-slate-100"
                                    }`}
                                >
                                    {preset}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
