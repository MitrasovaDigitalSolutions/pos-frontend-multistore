"use client";

import { Button } from "@/components/ui/button";
import { ROUTES } from "@/constants/routes";
import { useAppRouter } from "@/hooks/use-app-router";
import { IconAlertTriangle, IconInfoCircle } from "@tabler/icons-react";
import { WARNING_META } from "../../constants/pricing-constants";
import type { CalculateProductPricePayload, PricingWarning } from "../../types";

interface PricingWarningsBannerProps {
    warnings: PricingWarning[];
    canCalculate: boolean;
    isCalculating: boolean;
    onRecalculateWith: (payload: CalculateProductPricePayload) => void;
}

export function PricingWarningsBanner({
    warnings,
    canCalculate,
    isCalculating,
    onRecalculateWith,
}: PricingWarningsBannerProps) {
    const router = useAppRouter();

    if (!warnings || warnings.length === 0) return null;

    return (
        <div className="space-y-2">
            {warnings.map((w, idx) => {
                const meta = WARNING_META[w.code];
                const isWarning = w.severity === "warning";

                return (
                    <div
                        key={`${w.code}-${idx}`}
                        data-testid={`pricing-warning-${w.code}`}
                        className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            isWarning
                                ? "bg-amber-50/80 border-amber-200 text-amber-950"
                                : "bg-sky-50/80 border-sky-200 text-sky-950"
                        }`}
                    >
                        <div className="flex items-start gap-2.5 min-w-0">
                            {isWarning ? (
                                <IconAlertTriangle
                                    size={17}
                                    className="text-amber-600 shrink-0 mt-0.5"
                                />
                            ) : (
                                <IconInfoCircle
                                    size={17}
                                    className="text-sky-600 shrink-0 mt-0.5"
                                />
                            )}
                            <div className="space-y-0.5 min-w-0">
                                <p className="text-xs font-extrabold">
                                    {meta?.title ?? "Catatan Evaluasi Harga"}
                                </p>
                                <p className="text-[11px] leading-relaxed opacity-90">
                                    {w.message || meta?.fallbackMessage}
                                </p>
                            </div>
                        </div>

                        {w.code === "abnormal_overhead_spike" && canCalculate && (
                            <Button
                                type="button"
                                size="sm"
                                disabled={isCalculating}
                                onClick={() => onRecalculateWith({ lookback_days: 90 })}
                                className="h-9 px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                            >
                                {meta.ctaLabel}
                            </Button>
                        )}

                        {w.code === "high_master_margin_warning" && canCalculate && (
                            <Button
                                type="button"
                                size="sm"
                                disabled={isCalculating}
                                onClick={() =>
                                    onRecalculateWith({ margin_mode: "preserve_net_margin" })
                                }
                                className="h-9 px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                            >
                                {meta.ctaLabel}
                            </Button>
                        )}

                        {w.code === "no_pricing_expenses" && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => router.push(ROUTES.ADMIN_PRICING_COST_MAPPINGS)}
                                className="h-9 px-3.5 rounded-xl border-amber-300 bg-white text-amber-900 hover:bg-amber-100 text-xs font-bold shrink-0 cursor-pointer"
                            >
                                {meta.ctaLabel}
                            </Button>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
