"use client";

import { Button } from "@/components/ui/button";
import { ROUTES } from "@/constants/routes";
import { useAppRouter } from "@/hooks/use-app-router";
import { formatToReadableDate } from "@/lib/date-utils";
import {
    IconArrowRight,
    IconCalendarStats,
    IconLock,
} from "@tabler/icons-react";
import { LOOKBACK_DAY_OPTIONS } from "../../constants/pricing-constants";
import { InfoTooltip } from "../shared/info-tooltip";

interface CostMappingHeaderProps {
    lookbackDays: number;
    onLookbackDaysChange: (days: number) => void;
    windowStart?: string;
    windowEnd?: string;
    canEdit: boolean;
}

export function CostMappingHeader({
    lookbackDays,
    onLookbackDaysChange,
    windowStart,
    windowEnd,
    canEdit,
}: CostMappingHeaderProps) {
    const router = useAppRouter();

    return (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-3 sm:px-4 sm:py-3 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                    <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                        Pemetaan Biaya Harga
                    </h1>
                    <InfoTooltip
                        ariaLabel="Info Pemetaan Biaya"
                        side="bottom"
                        content={
                            <div className="space-y-1">
                                <p>
                                    Kelompokkan kategori pengeluaran agar sistem menghitung total biaya produksi &amp; operasional per unit secara akurat. Perubahan tersimpan otomatis.
                                </p>
                                <p className="text-amber-300">
                                    Biarkan pembelian bahan baku stok atau aset di kolom Dikecualikan agar tidak terhitung ganda.
                                </p>
                            </div>
                        }
                    />
                    {!canEdit && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                            <IconLock size={11} />
                            Baca Saja
                        </span>
                    )}
                </div>
                {windowStart && windowEnd && (
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                        <IconCalendarStats size={13} className="text-emerald-600 shrink-0" />
                        <span>
                            {formatToReadableDate(windowStart)} – {formatToReadableDate(windowEnd)}
                        </span>
                    </div>
                )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                <div
                    role="group"
                    aria-label="Rentang Evaluasi"
                    className="inline-flex items-center bg-slate-100/90 p-0.5 rounded-xl border border-slate-200/80"
                >
                    <span className="text-[11px] font-bold text-slate-500 px-2 hidden sm:inline">
                        Periode:
                    </span>
                    {LOOKBACK_DAY_OPTIONS.map((opt) => (
                        <button
                            key={opt.value}
                            type="button"
                            onClick={() => onLookbackDaysChange(opt.value)}
                            className={`h-8 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex-1 sm:flex-initial ${
                                lookbackDays === opt.value
                                    ? "bg-white text-emerald-700 shadow-2xs"
                                    : "text-slate-600 hover:text-slate-900"
                            }`}
                        >
                            {opt.label}
                        </button>
                    ))}
                </div>

                <Button
                    type="button"
                    onClick={() => router.push(ROUTES.ADMIN_PRICE_RECOMMENDATIONS)}
                    className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold gap-1.5 cursor-pointer shadow-xs"
                >
                    <span>Radar Harga</span>
                    <IconArrowRight size={14} />
                </Button>
            </div>
        </div>
    );
}
