"use client";

import { formatRupiah } from "@/hooks/use-format-rupiah";
import { formatCompactRupiah } from "../../utils/pricing-calculator";
import { InfoTooltip } from "../shared/info-tooltip";
import type { CostMappingBoardData, PricingSettingsSummary, RadarSummary } from "../../types";

interface PriceRadarKpisProps {
    summary: RadarSummary;
    settings: PricingSettingsSummary;
    costMapping?: CostMappingBoardData | null;
}

export function PriceRadarKpis({ summary, settings, costMapping }: PriceRadarKpisProps) {
    const directBatchAmount =
        costMapping?.components.find((c) => c.key === "direct_batch_cost")?.amount_window ?? 0;
    const monthlyOverheadAmount =
        costMapping?.components.find((c) => c.key === "monthly_overhead")?.amount_window ?? 0;
    const totalMappedAmount = costMapping?.summary.assigned_window_total ?? 0;

    return (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-2xs space-y-0.5">
                <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-slate-500 truncate">
                        Biaya Terpetakan ({settings.lookback_days}h)
                    </span>
                    <InfoTooltip
                        ariaLabel="Info Biaya Terpetakan"
                        content={`Total biaya proses (${formatRupiah(directBatchAmount)}) dan operasional bulanan (${formatRupiah(monthlyOverheadAmount)}) dalam ${settings.lookback_days} hari terakhir.`}
                    />
                </div>
                <span className="text-base sm:text-lg font-extrabold font-mono text-slate-900 tabular-nums block">
                    {formatRupiah(totalMappedAmount)}
                </span>
                <span className="text-[10px] text-emerald-700 font-semibold block truncate">
                    Proses {formatCompactRupiah(directBatchAmount)} · Bln {formatCompactRupiah(monthlyOverheadAmount)}
                </span>
            </div>

            <div className="p-3 rounded-xl bg-white border border-rose-200/80 border-l-4 border-l-rose-500 shadow-2xs space-y-0.5">
                <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-slate-500 truncate">
                        Perlu Naik Harga
                    </span>
                    <InfoTooltip
                        ariaLabel="Info Perlu Naik Harga"
                        content="Produk dengan biaya penuh meningkat melampaui batas wajar sehingga margin bersih saat ini tertekan."
                    />
                </div>
                <span className="text-base sm:text-lg font-extrabold text-rose-700 tabular-nums block">
                    {summary.increase} Produk
                </span>
                <span className="text-[10px] font-semibold text-rose-600 block">
                    Margin tertekan
                </span>
            </div>

            <div className="p-3 rounded-xl bg-white border border-sky-200/80 border-l-4 border-l-sky-500 shadow-2xs space-y-0.5">
                <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-slate-500 truncate">
                        Bisa Turun Harga
                    </span>
                    <InfoTooltip
                        ariaLabel="Info Bisa Turun Harga"
                        content="Biaya produksi lebih efisien sehingga harga jual berpeluang diturunkan atau dipromosikan tanpa mengorbankan margin."
                    />
                </div>
                <span className="text-base sm:text-lg font-extrabold text-sky-700 tabular-nums block">
                    {summary.decrease} Produk
                </span>
                <span className="text-[10px] font-semibold text-sky-600 block">
                    Lebih efisien
                </span>
            </div>

            <div className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-2xs space-y-0.5">
                <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-slate-500 truncate">
                        Status Hitungan
                    </span>
                    <InfoTooltip
                        ariaLabel="Info Status Hitungan"
                        content="Menampilkan jumlah produk yang hitungan harganya masih valid (24 jam) dibanding total produk jadi aktif."
                    />
                </div>
                <span className="text-base sm:text-lg font-extrabold text-emerald-700 tabular-nums block">
                    {summary.fresh} / {summary.total_products} Terbaru
                </span>
                <span className="text-[10px] text-slate-500 block truncate">
                    {summary.uncached > 0
                        ? `${summary.uncached} belum dihitung`
                        : summary.hold > 0
                          ? `${summary.hold} tertahan`
                          : "Semua data mutakhir"}
                </span>
            </div>
        </div>
    );
}
