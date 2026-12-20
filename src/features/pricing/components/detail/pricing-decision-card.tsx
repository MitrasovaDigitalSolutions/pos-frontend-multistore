"use client";

import { useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { FormInput } from "@/components/forms/form-input";
import { FormNominalInput } from "@/components/forms/form-nominal-input";
import { FormNumberInput } from "@/components/forms/form-number-input";
import { FormSelect } from "@/components/forms/form-select";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import {
    IconAlertTriangle,
    IconCheck,
    IconChevronDown,
    IconChevronUp,
    IconLock,
    IconSettings,
} from "@tabler/icons-react";
import {
    ACTION_SUGGESTION_META,
    LOOKBACK_DAY_OPTIONS,
    MARGIN_MODE_META,
    ROUNDING_STEP_OPTIONS,
} from "../../constants/pricing-constants";
import {
    applyFinalPriceSchema,
    calculationParamsSchema,
    type ApplyFinalPriceFormValues,
    type CalculationParamsFormValues,
} from "../../schemas/pricing-schema";
import type {
    ApplyProductPricePayload,
    CalculateProductPricePayload,
    MarginMode,
    ProductPriceRecommendation,
} from "../../types";
import {
    calculateFinalPricePreview,
    formatSignedRupiah,
} from "../../utils/pricing-calculator";
import { InfoTooltip } from "../shared/info-tooltip";

interface PricingDecisionCardProps {
    recommendation: ProductPriceRecommendation;
    canCalculate: boolean;
    canApplyPrice: boolean;
    branchCanEditPrice: boolean;
    hasManageProducts: boolean;
    isCalculating: boolean;
    isApplying: boolean;
    onRecalculate: (payload: CalculateProductPricePayload) => void;
    onApplyFinalPrice: (payload: ApplyProductPricePayload) => Promise<void>;
}

export function PricingDecisionCard({
    recommendation,
    canCalculate,
    canApplyPrice,
    branchCanEditPrice,
    hasManageProducts,
    isCalculating,
    isApplying,
    onRecalculate,
    onApplyFinalPrice,
}: PricingDecisionCardProps) {
    const initialFinalPrice =
        recommendation.recommended_selling_price > 0
            ? recommendation.recommended_selling_price
            : recommendation.current_selling_price;

    const [showParams, setShowParams] = useState<boolean>(false);
    const [isApplyConfirmOpen, setIsApplyConfirmOpen] = useState(false);

    const paramsForm = useForm<CalculationParamsFormValues>({
        resolver: zodResolver(calculationParamsSchema),
        defaultValues: {
            margin_mode: recommendation.margin_mode,
            target_margin_percent: recommendation.target_margin_percent ?? 0,
            rounding_step: recommendation.rounding_step || 500,
            min_change_threshold: recommendation.min_change_threshold ?? 1000,
            lookback_days: recommendation.lookback_days || 30,
        },
    });

    const applyForm = useForm<ApplyFinalPriceFormValues>({
        resolver: zodResolver(applyFinalPriceSchema),
        defaultValues: {
            final_selling_price: initialFinalPrice,
            catatan: "",
        },
    });

    const watchedLookbackDays = useWatch({
        control: paramsForm.control,
        name: "lookback_days",
    });

    const watchedFinalPrice = useWatch({
        control: applyForm.control,
        name: "final_selling_price",
    });

    const parsedFinalPrice = Number(watchedFinalPrice) || 0;
    const actionMeta = ACTION_SUGGESTION_META[recommendation.action_suggestion];
    const presets = recommendation.breakdown_json?.presets;

    const preview = calculateFinalPricePreview({
        finalSellingPrice: parsedFinalPrice,
        currentSellingPrice: recommendation.current_selling_price,
        fullCostPerUnit: recommendation.full_cost_per_unit,
        targetMarginPercent: recommendation.target_margin_percent,
        batchQty:
            recommendation.product_production_qty > 0
                ? recommendation.product_production_qty
                : 100,
    });

    const handleApplyParams = paramsForm.handleSubmit(
        (values) => {
            onRecalculate(values);
        },
        (errors) => {
            const firstError = Object.values(errors)[0];
            toast.error(firstError?.message || "Parameter hitung tidak valid.");
        },
    );

    const handleOpenApplyConfirm = applyForm.handleSubmit(
        () => {
            setIsApplyConfirmOpen(true);
        },
        (errors) => {
            const firstError = Object.values(errors)[0];
            toast.error(firstError?.message || "Harga jual final tidak valid.");
        },
    );

    const handleConfirmApply = async () => {
        const values = applyForm.getValues();
        await onApplyFinalPrice({
            recommendation_uid: recommendation.uid,
            final_selling_price: Number(values.final_selling_price) || 0,
            catatan: values.catatan?.trim() || undefined,
        });
        setIsApplyConfirmOpen(false);
    };

    const effectiveBatchQty =
        recommendation.product_production_qty > 0
            ? recommendation.product_production_qty
            : 100;

    return (
        <div className="bg-white border-2 border-emerald-500/70 rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3">
            {/* Headline Status + Recommendation */}
            <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${actionMeta.badgeClass}`}
                    >
                        {actionMeta.label}
                    </span>
                    <div className="flex items-center gap-1">
                        <span className="text-[11px] font-semibold text-slate-500">
                            Rekomendasi Sistem
                        </span>
                        <InfoTooltip
                            ariaLabel="Info Harga Rekomendasi"
                            content="Angka ini bersifat saran (advisory). Harga kasir hanya berubah setelah Anda menentukan harga final dan klik Terapkan."
                        />
                    </div>
                </div>

                <div className="flex items-baseline gap-2.5 flex-wrap pt-0.5">
                    <span className="text-2xl font-extrabold font-mono text-emerald-700 tabular-nums">
                        {formatRupiah(recommendation.recommended_selling_price)}
                    </span>
                    {recommendation.price_delta !== 0 && (
                        <span
                            className={`text-xs font-mono font-bold ${
                                recommendation.price_delta > 0
                                    ? "text-rose-600"
                                    : "text-sky-600"
                            }`}
                        >
                            {formatSignedRupiah(recommendation.price_delta)} dari{" "}
                            {formatRupiah(recommendation.current_selling_price)}
                        </span>
                    )}
                </div>
            </div>

            {/* 2 Mode Acuan Margin */}
            <div className="space-y-1">
                <span className="text-[11px] font-bold text-slate-600 block">
                    Mode Acuan Margin
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(["preserve_net_margin", "apply_master_margin"] as MarginMode[]).map(
                        (mode) => {
                            const info = MARGIN_MODE_META[mode];
                            const isSelected = recommendation.margin_mode === mode;
                            return (
                                <button
                                    key={mode}
                                    type="button"
                                    disabled={!canCalculate || isCalculating}
                                    onClick={() => {
                                        if (mode !== recommendation.margin_mode) {
                                            onRecalculate({ margin_mode: mode });
                                        }
                                    }}
                                    className={`text-left p-2 rounded-xl border transition-all cursor-pointer disabled:opacity-60 ${
                                        isSelected
                                            ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-500/20"
                                            : "border-slate-200 bg-white hover:bg-slate-50"
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-1">
                                        <span className="text-xs font-extrabold text-slate-900">
                                            {info.label}
                                        </span>
                                        {mode === "preserve_net_margin" && (
                                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700">
                                                Default
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">
                                        {mode === "preserve_net_margin"
                                            ? `Acuan ${recommendation.actual_net_margin_percent.toFixed(1)}%`
                                            : `Master ${recommendation.master_margin_percent.toFixed(1)}%`}
                                    </p>
                                </button>
                            );
                        },
                    )}
                </div>
            </div>

            {/* Collapsible Simulation Parameters */}
            <div className="border border-slate-200/80 rounded-xl bg-slate-50/50">
                <button
                    type="button"
                    onClick={() => setShowParams((prev) => !prev)}
                    className="w-full h-9 px-3 flex items-center justify-between text-xs font-bold text-slate-700 cursor-pointer"
                >
                    <span className="inline-flex items-center gap-1.5">
                        <IconSettings size={14} className="text-slate-500" />
                        Sesuaikan Parameter Hitung
                    </span>
                    {showParams ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
                </button>

                {showParams && (
                    <FormProvider {...paramsForm}>
                        <div className="p-3 pt-2 border-t border-slate-200/70 space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-start">
                                <FormNumberInput<CalculationParamsFormValues>
                                    name="target_margin_percent"
                                    label="Target Margin (%)"
                                    allowNegative={true}
                                    allowDecimal={true}
                                    min={-99}
                                    max={1000}
                                    disabled={!canCalculate}
                                    className="h-9 text-xs md:text-xs font-mono bg-white"
                                />

                                <FormSelect<CalculationParamsFormValues>
                                    name="rounding_step"
                                    label="Pembulatan"
                                    size="sm"
                                    disabled={!canCalculate}
                                    className="h-9 rounded-xl bg-white"
                                    options={ROUNDING_STEP_OPTIONS.map((opt) => ({
                                        value: String(opt.value),
                                        label: opt.label,
                                    }))}
                                />

                                <FormNominalInput<CalculationParamsFormValues>
                                    name="min_change_threshold"
                                    label="Threshold Stabil"
                                    showCalculator={false}
                                    disabled={!canCalculate}
                                    className="h-9 text-xs md:text-xs font-mono bg-white"
                                />
                            </div>

                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                                <div className="flex items-center gap-1.5">
                                    {LOOKBACK_DAY_OPTIONS.map((opt) => (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            disabled={!canCalculate}
                                            onClick={() =>
                                                paramsForm.setValue("lookback_days", opt.value, {
                                                    shouldValidate: true,
                                                })
                                            }
                                            className={`h-8 px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                                watchedLookbackDays === opt.value
                                                    ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                                                    : "border-slate-200 bg-white text-slate-600"
                                            }`}
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>

                                {canCalculate && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={isCalculating}
                                        onClick={handleApplyParams}
                                        className="h-9 px-3 rounded-xl border-emerald-300 bg-emerald-50/80 hover:bg-emerald-100 text-emerald-800 text-xs font-bold cursor-pointer"
                                    >
                                        {isCalculating ? "Menghitung..." : "Hitung Simulasi"}
                                    </Button>
                                )}
                            </div>
                        </div>
                    </FormProvider>
                )}
            </div>

            {/* Editable Final Price Input + Presets using Reusable Form Components */}
            <FormProvider {...applyForm}>
                <div className="space-y-2">
                    <div className="flex items-center gap-1.5">
                        <label
                            htmlFor="final_selling_price"
                            className="text-xs font-bold text-slate-800"
                        >
                            Harga Jual Final (Rp)
                        </label>
                        <InfoTooltip
                            ariaLabel="Info Harga Jual Final"
                            content="Pilih preset pembulatan, ketik langsung nominal baru, atau gunakan tombol kalkulator di kanan input."
                        />
                    </div>

                    {presets && (
                        <div className="grid grid-cols-3 gap-1.5">
                            {[
                                { label: "Eksak", value: presets.exact },
                                { label: "Bulat 500", value: presets.round_500 },
                                { label: "Bulat 1rb", value: presets.round_1000 },
                            ].map((preset) => {
                                const isActive = parsedFinalPrice === preset.value;
                                return (
                                    <button
                                        key={preset.label}
                                        type="button"
                                        onClick={() =>
                                            applyForm.setValue(
                                                "final_selling_price",
                                                preset.value,
                                                { shouldValidate: true },
                                            )
                                        }
                                        className={`h-9 px-2 rounded-xl border text-[11px] font-bold cursor-pointer transition-all truncate ${
                                            isActive
                                                ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                        }`}
                                    >
                                        {preset.label}:{" "}
                                        <span className="font-mono">
                                            {preset.value.toLocaleString("id-ID")}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    <FormNominalInput<ApplyFinalPriceFormValues>
                        name="final_selling_price"
                        data-testid="final-selling-price-input"
                        showCalculator={true}
                        className="h-11 text-base md:text-base font-mono font-extrabold text-slate-900 border-emerald-500/70 focus-visible:ring-emerald-500/30"
                    />

                    {/* Live Client-Side Margin Preview Feedback */}
                    <div className="flex items-center justify-between text-[11px] px-1">
                        <span className="text-slate-600">
                            Margin bersih harga pilihan:{" "}
                            <strong
                                data-testid="live-net-margin-preview"
                                className={`font-mono ${
                                    preview.riskLevel === "loss"
                                        ? "text-rose-700"
                                        : preview.riskLevel === "below_target"
                                          ? "text-amber-700"
                                          : "text-emerald-700"
                                }`}
                            >
                                {preview.netMarginPercent.toFixed(2)}%
                            </strong>
                        </span>
                        <span className="font-mono text-slate-500">
                            Laba/unit: {formatRupiah(preview.profitPerUnit)}
                        </span>
                    </div>

                    {preview.riskLevel === "loss" && (
                        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-800">
                            <IconAlertTriangle size={15} className="text-rose-600 shrink-0" />
                            <span>
                                Harga di bawah Full Cost (
                                {formatRupiah(recommendation.full_cost_per_unit)}) — berpotensi rugi per unit.
                            </span>
                        </div>
                    )}

                    <FormInput<ApplyFinalPriceFormValues>
                        name="catatan"
                        maxLength={255}
                        placeholder="Catatan (opsional)..."
                        className="h-9 text-xs md:text-xs"
                    />
                </div>
            </FormProvider>

            {/* Compact Impact Table */}
            <div className="border border-slate-200/80 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-50 border-b border-slate-200/80 text-[10px] font-extrabold uppercase text-slate-500">
                            <tr>
                                <th className="py-2 px-3">Skenario</th>
                                <th className="py-2 px-2 text-right">Harga Jual</th>
                                <th className="py-2 px-2 text-right">Margin</th>
                                <th className="py-2 px-3 text-right">
                                    Laba / {effectiveBatchQty} unit
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                            <tr>
                                <td className="py-2 px-3 font-sans font-semibold text-slate-600">
                                    Harga Berlaku
                                </td>
                                <td className="py-2 px-2 text-right text-slate-700">
                                    {formatRupiah(recommendation.current_selling_price)}
                                </td>
                                <td className="py-2 px-2 text-right text-slate-700">
                                    {preview.currentNetMarginPercent.toFixed(1)}%
                                </td>
                                <td className="py-2 px-3 text-right text-slate-700">
                                    {formatRupiah(preview.currentBatchProfit)}
                                </td>
                            </tr>
                            <tr className="bg-emerald-50/40 font-bold">
                                <td className="py-2 px-3 font-sans text-emerald-900">
                                    Harga Final Pilihan
                                </td>
                                <td className="py-2 px-2 text-right text-emerald-800">
                                    {formatRupiah(preview.finalSellingPrice)}
                                </td>
                                <td className="py-2 px-2 text-right text-emerald-800">
                                    {preview.netMarginPercent.toFixed(1)}%
                                </td>
                                <td className="py-2 px-3 text-right text-emerald-800">
                                    {formatRupiah(preview.projectedBatchProfit)}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Single Primary CTA */}
            {canApplyPrice ? (
                <Button
                    type="button"
                    data-testid="apply-final-price-btn"
                    disabled={isApplying || isCalculating}
                    onClick={handleOpenApplyConfirm}
                    className="h-10 w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold gap-1.5 cursor-pointer shadow-sm"
                >
                    <IconCheck size={16} />
                    <span>
                        {isApplying
                            ? "Menerapkan Harga..."
                            : `Terapkan Harga Final (${formatRupiah(parsedFinalPrice)})`}
                    </span>
                </Button>
            ) : (
                <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 flex items-center gap-2 text-xs text-slate-600 font-semibold">
                    <IconLock size={16} className="text-slate-500 shrink-0" />
                    <span>
                        {!hasManageProducts
                            ? "Hanya pengguna dengan izin kelola produk yang dapat menerapkan perubahan harga jual."
                            : !branchCanEditPrice
                              ? "Kebijakan Pusat menonaktifkan ubah harga jual langsung di toko cabang."
                              : "Akses ubah harga tidak tersedia."}
                    </span>
                </div>
            )}

            <ConfirmDialog
                open={isApplyConfirmOpen}
                onOpenChange={setIsApplyConfirmOpen}
                title="Konfirmasi Perubahan Harga Jual"
                description={
                    <div className="space-y-2 text-left text-xs text-slate-600">
                        <p>
                            Harga jual kasir dan master toko untuk produk ini akan diperbarui menjadi keputusan final Anda:
                        </p>
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between font-mono">
                            <span className="text-slate-500">
                                {formatRupiah(recommendation.current_selling_price)}
                            </span>
                            <span className="text-slate-400">→</span>
                            <span className="font-extrabold text-emerald-700 text-sm">
                                {formatRupiah(parsedFinalPrice)}
                            </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                            Margin bersih baru: <strong>{preview.netMarginPercent.toFixed(2)}%</strong>
                        </p>
                    </div>
                }
                confirmText="Ya, Simpan Harga Final"
                cancelText="Batal"
                isLoading={isApplying}
                onConfirm={handleConfirmApply}
            />
        </div>
    );
}
