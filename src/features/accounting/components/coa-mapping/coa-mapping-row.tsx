"use client";

import { useWatch } from "react-hook-form";
import { FormCoaPicker } from "../shared/form-coa-picker";
import type { CoaMapping } from "@/features/accounting/api/coa-mapping-api";
import { getCoaSlotMeta } from "@/features/accounting/constants/coa-mapping-constants";
import { AlertTriangle, PenTool } from "lucide-react";

interface CoaMappingRowProps {
    m: CoaMapping;
    isDirty: boolean;
    isLoadingCoas?: boolean;
}

export function CoaMappingRow({
    m,
    isDirty,
}: CoaMappingRowProps) {
    const fieldName = `${m.transaction_type}:${m.slot}`;

    // Watch current form value to check if it's unconfigured
    const currentValue = useWatch({ name: fieldName });
    const isUnconfigured = !currentValue;

    const { label, description } = getCoaSlotMeta(m.slot);

    return (
        <div className="grid grid-cols-1 md:grid-cols-[1fr_320px] items-center gap-4 py-4 px-2 rounded-xl transition-all hover:bg-slate-50/50 dark:hover:bg-slate-800/20 border-b border-slate-100 last:border-0 dark:border-slate-800/60">
            <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 text-sm">
                        {label}
                    </span>
                    <code className="text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded">
                        {m.slot}
                    </code>

                    {/* Visual Status Badges */}
                    {isDirty && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 px-2 py-0.5 rounded-full border border-amber-200/50 dark:border-amber-500/20 shadow-sm animate-pulse">
                            <PenTool className="h-3 w-3" />
                            Diubah
                        </span>
                    )}
                    {isUnconfigured && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400 px-2 py-0.5 rounded-full border border-rose-200/50 dark:border-rose-500/20 shadow-sm">
                            <AlertTriangle className="h-3 w-3 animate-bounce" style={{ animationDuration: "2s" }} />
                            Belum Diatur
                        </span>
                    )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-2xl">
                    {description}
                </p>
            </div>

            <div className="w-full">
                <FormCoaPicker
                    name={fieldName}
                    placeholder="Pilih Akun CoA..."
                    dialogTitle={`Pilih Akun untuk ${label}`}
                    wrapperClassName="w-full"
                    size="md"
                />
            </div>
        </div>
    );
}
