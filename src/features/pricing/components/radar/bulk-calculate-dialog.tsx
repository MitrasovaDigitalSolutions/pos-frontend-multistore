"use client";

import { useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormNominalInput } from "@/components/forms/form-nominal-input";
import { FormSelect } from "@/components/forms/form-select";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    LOOKBACK_DAY_OPTIONS,
    MARGIN_MODE_META,
    ROUNDING_STEP_OPTIONS,
} from "../../constants/pricing-constants";
import {
    calculationParamsSchema,
    type CalculationParamsFormValues,
} from "../../schemas/pricing-schema";
import type {
    BulkCalculatePayload,
    MarginMode,
    PricingSettingsSummary,
} from "../../types";

interface BulkCalculateDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    settings: PricingSettingsSummary;
    isPending: boolean;
    progressText?: string | null;
    onConfirm: (payload: BulkCalculatePayload) => Promise<void>;
}

interface BulkCalculateFormBodyProps {
    settings: PricingSettingsSummary;
    isPending: boolean;
    progressText?: string | null;
    onCancel: () => void;
    onConfirm: (payload: BulkCalculatePayload) => Promise<void>;
}

function BulkCalculateFormBody({
    settings,
    isPending,
    progressText,
    onCancel,
    onConfirm,
}: BulkCalculateFormBodyProps) {
    const [onlyStale, setOnlyStale] = useState(false);

    const form = useForm<CalculationParamsFormValues>({
        resolver: zodResolver(calculationParamsSchema),
        defaultValues: {
            margin_mode: settings.margin_mode,
            rounding_step: settings.rounding_step,
            min_change_threshold: settings.min_change_threshold ?? 1000,
            lookback_days: settings.lookback_days || 30,
        },
    });

    const watchedMarginMode = useWatch({
        control: form.control,
        name: "margin_mode",
    });

    const watchedLookbackDays = useWatch({
        control: form.control,
        name: "lookback_days",
    });

    const handleSubmit = form.handleSubmit(async (values) => {
        await onConfirm({
            margin_mode: values.margin_mode,
            rounding_step: values.rounding_step,
            min_change_threshold: values.min_change_threshold,
            lookback_days: values.lookback_days,
            only_stale: onlyStale,
        });
    });

    return (
        <FormProvider {...form}>
            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                        Mode Acuan Margin
                    </span>
                    <div className="grid grid-cols-1 gap-2">
                        {(["preserve_net_margin", "apply_master_margin"] as MarginMode[]).map(
                            (mode) => {
                                const info = MARGIN_MODE_META[mode];
                                const isSelected = watchedMarginMode === mode;
                                return (
                                    <button
                                        key={mode}
                                        type="button"
                                        onClick={() =>
                                            form.setValue("margin_mode", mode, {
                                                shouldValidate: true,
                                            })
                                        }
                                        className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                                            isSelected
                                                ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-500/30"
                                                : "border-slate-200 bg-white hover:bg-slate-50"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-extrabold text-slate-900">
                                                {info.label}
                                            </span>
                                            {mode === "preserve_net_margin" && (
                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                                                    Disarankan
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                                            {info.description}
                                        </p>
                                    </button>
                                );
                            },
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                    <FormSelect<CalculationParamsFormValues>
                        name="rounding_step"
                        label="Pembulatan Harga Saran"
                        size="sm"
                        className="h-10 rounded-xl bg-white"
                        options={ROUNDING_STEP_OPTIONS.map((opt) => ({
                            value: String(opt.value),
                            label: opt.label,
                        }))}
                    />

                    <FormNominalInput<CalculationParamsFormValues>
                        name="min_change_threshold"
                        label="Batas Perubahan Stabil (Rp)"
                        showCalculator={false}
                        className="h-10 text-xs md:text-xs font-mono"
                    />
                </div>

                <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                        Rentang Evaluasi Data
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                        {LOOKBACK_DAY_OPTIONS.map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() =>
                                    form.setValue("lookback_days", opt.value, {
                                        shouldValidate: true,
                                    })
                                }
                                className={`h-9 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                                    watchedLookbackDays === opt.value
                                        ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                }`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                </div>

                <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 cursor-pointer select-none">
                    <input
                        type="checkbox"
                        checked={onlyStale}
                        onChange={(e) => setOnlyStale(e.target.checked)}
                        disabled={isPending}
                        className="mt-0.5 h-4 w-4 accent-emerald-600 rounded border-slate-300 cursor-pointer"
                    />
                    <span className="text-[11px] text-slate-700 leading-snug">
                        <strong className="text-slate-900">
                            Hanya hitung produk belum dihitung / kadaluarsa
                        </strong>
                        <span className="block text-slate-500">
                            Lebih cepat untuk toko dengan ratusan hingga ribuan produk.
                        </span>
                    </span>
                </label>

                <DialogFooter className="pt-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onCancel}
                        disabled={isPending}
                        className="rounded-xl"
                    >
                        Batal
                    </Button>
                    <Button
                        type="submit"
                        disabled={isPending}
                        className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                        {isPending
                            ? progressText || "Menghitung..."
                            : onlyStale
                              ? "Hitung Produk Tertinggal"
                              : "Hitung Ulang Semua Produk"}
                    </Button>
                </DialogFooter>
            </form>
        </FormProvider>
    );
}

export function BulkCalculateDialog({
    open,
    onOpenChange,
    settings,
    isPending,
    progressText,
    onConfirm,
}: BulkCalculateDialogProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg rounded-2xl p-5 bg-white">
                <DialogHeader>
                    <DialogTitle className="text-base font-extrabold text-slate-900">
                        Hitung Ulang Rekomendasi Harga Massal
                    </DialogTitle>
                    <DialogDescription className="text-xs text-slate-500">
                        Hitung ulang rekomendasi harga seluruh produk jadi. Harga jual kasir tetap aman sampai diterapkan manual.
                    </DialogDescription>
                </DialogHeader>

                {open && (
                    <BulkCalculateFormBody
                        key={`${settings.margin_mode}-${settings.rounding_step}-${settings.lookback_days}`}
                        settings={settings}
                        isPending={isPending}
                        progressText={progressText}
                        onCancel={() => onOpenChange(false)}
                        onConfirm={onConfirm}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}
