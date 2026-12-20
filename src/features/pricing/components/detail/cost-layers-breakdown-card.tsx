"use client";

import { useState } from "react";
import { useAppRouter } from "@/hooks/use-app-router";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { IconChevronDown, IconChevronUp, IconExternalLink } from "@tabler/icons-react";
import type { ProductPriceRecommendation } from "../../types";
import { formatSignedRupiah } from "../../utils/pricing-calculator";
import { InfoTooltip } from "../shared/info-tooltip";

interface CostLayersBreakdownCardProps {
    recommendation: ProductPriceRecommendation;
}

export function CostLayersBreakdownCard({
    recommendation,
}: CostLayersBreakdownCardProps) {
    const router = useAppRouter();
    const [showDetailAccordion, setShowDetailAccordion] = useState(false);

    const breakdown = recommendation.breakdown_json;
    const totalFullCost = Number(recommendation.full_cost_per_unit || 0);
    const prevFullCost = recommendation.previous_full_cost_per_unit;
    const fullCostDelta =
        prevFullCost !== null ? totalFullCost - Number(prevFullCost) : null;

    const rawMatCost = Number(recommendation.raw_material_hpp || 0);
    const directBatchCost = Number(recommendation.direct_production_cost_per_unit || 0);
    const overheadCost = Number(recommendation.general_overhead_per_unit || 0);

    const pctRaw = totalFullCost > 0 ? Math.round((rawMatCost / totalFullCost) * 1000) / 10 : 0;
    const pctBatch =
        totalFullCost > 0 ? Math.round((directBatchCost / totalFullCost) * 1000) / 10 : 0;
    const pctOverhead =
        totalFullCost > 0 ? Math.max(0, Math.round((100 - pctRaw - pctBatch) * 10) / 10) : 0;

    const prevRawMat = recommendation.previous_raw_material_hpp;
    const rawMatDelta = prevRawMat !== null ? rawMatCost - Number(prevRawMat) : null;

    const rawExtra = Number(breakdown?.raw_material_extra_per_unit || 0);
    const directCategories = breakdown?.direct_batch_categories || [];
    const directBatches = breakdown?.direct_batches || [];
    const overheadCategories = breakdown?.monthly_overhead_categories || [];

    return (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 sm:p-4 shadow-2xs space-y-3">
            {/* Header & Total Full Cost */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                    <h2 className="text-sm font-extrabold text-slate-900">
                        Komposisi Full Cost (3 Lapisan)
                    </h2>
                    <InfoTooltip
                        ariaLabel="Info Komposisi Full Cost"
                        content="Perbandingan rata-rata modal bahan, biaya proses batch, dan operasional bulanan per unit pada periode lalu terhadap periode evaluasi saat ini."
                    />
                </div>

                <div className="sm:text-right flex sm:flex-col items-baseline sm:items-end justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Total Full Cost / Unit
                    </span>
                    <div className="inline-flex items-baseline gap-1.5">
                        <span className="text-lg font-extrabold font-mono text-slate-900 tabular-nums">
                            {formatRupiah(totalFullCost)}
                        </span>
                        {fullCostDelta !== null && fullCostDelta !== 0 && (
                            <span
                                className={`text-xs font-mono font-bold ${
                                    fullCostDelta > 0 ? "text-rose-600" : "text-emerald-600"
                                }`}
                            >
                                ({formatSignedRupiah(fullCostDelta)})
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Stacked Proportion Bar */}
            <div className="space-y-1.5">
                <div className="h-5 w-full rounded-lg overflow-hidden flex bg-slate-100 border border-slate-200/70 text-[10px] font-bold text-white">
                    {pctRaw > 0 && (
                        <div
                            style={{ width: `${pctRaw}%` }}
                            className="bg-emerald-600 flex items-center justify-center px-1.5 truncate"
                            title={`HPP Bahan Baku: ${pctRaw}%`}
                        >
                            {pctRaw >= 18 ? `Bahan ${pctRaw}%` : ""}
                        </div>
                    )}
                    {pctBatch > 0 && (
                        <div
                            style={{ width: `${pctBatch}%` }}
                            className="bg-indigo-500 flex items-center justify-center px-1.5 truncate"
                            title={`Biaya Proses Batch: ${pctBatch}%`}
                        >
                            {pctBatch >= 14 ? `Proses ${pctBatch}%` : ""}
                        </div>
                    )}
                    {pctOverhead > 0 && (
                        <div
                            style={{ width: `${pctOverhead}%` }}
                            className="bg-amber-500 flex items-center justify-center px-1.5 truncate"
                            title={`Operasional Bulanan: ${pctOverhead}%`}
                        >
                            {pctOverhead >= 14 ? `Bulanan ${pctOverhead}%` : ""}
                        </div>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
                        Bahan Baku ({pctRaw}%)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                        Biaya Proses Batch ({pctBatch}%)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                        Operasional Bulanan ({pctOverhead}%)
                    </span>
                </div>
            </div>

            {/* 4-Column Comparison Table */}
            <div className="border border-slate-200/80 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse min-w-[520px]">
                        <thead className="bg-slate-50 border-b border-slate-200/80 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                            <tr>
                                <th className="py-2.5 px-3.5">Komponen Biaya</th>
                                <th className="py-2.5 px-3 text-right">Periode Lalu</th>
                                <th className="py-2.5 px-3 text-right">Saat Ini</th>
                                <th className="py-2.5 px-3.5 text-right">Selisih</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            <tr>
                                <td className="py-2 px-3">
                                    <div className="flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
                                        <span className="font-bold text-slate-900">
                                            1. HPP Bahan Baku
                                        </span>
                                        <InfoTooltip
                                            ariaLabel="Info HPP Bahan Baku"
                                            content={`Rata-rata modal bahan baku stok gudang${
                                                rawExtra > 0
                                                    ? ` ditambah ${formatRupiah(rawExtra)} bahan penunjang non-stok`
                                                    : ""
                                            }.`}
                                        />
                                    </div>
                                </td>
                                <td className="py-2 px-3 text-right font-mono text-slate-500 tabular-nums">
                                    {prevRawMat !== null ? formatRupiah(prevRawMat) : "—"}
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                                    {formatRupiah(rawMatCost)}
                                </td>
                                <td
                                    className={`py-2 px-3 text-right font-mono font-bold tabular-nums ${
                                        rawMatDelta && rawMatDelta > 0
                                            ? "text-rose-600"
                                            : rawMatDelta && rawMatDelta < 0
                                              ? "text-emerald-600"
                                              : "text-slate-400"
                                    }`}
                                >
                                    {formatSignedRupiah(rawMatDelta)}
                                </td>
                            </tr>

                            <tr>
                                <td className="py-2 px-3">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
                                        <span className="font-bold text-slate-900">
                                            2. Biaya Proses Batch
                                        </span>
                                        <span className="text-[10px] text-slate-400">
                                            ({directCategories.length} kat · {directBatches.length} batch)
                                        </span>
                                        <InfoTooltip
                                            ariaLabel="Info Biaya Proses Batch"
                                            content="Biaya kerja atau jasa yang dicatat langsung pada tiap batch produksi, dibagi proporsional per unit bagus."
                                        />
                                    </div>
                                </td>
                                <td className="py-2 px-3 text-right font-mono text-slate-400">
                                    —
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                                    {formatRupiah(directBatchCost)}
                                </td>
                                <td className="py-2 px-3 text-right font-mono text-slate-400">
                                    —
                                </td>
                            </tr>

                            <tr>
                                <td className="py-2 px-3">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                                        <span className="font-bold text-slate-900">
                                            3. Operasional Bulanan
                                        </span>
                                        <span className="text-[10px] text-slate-400 font-mono">
                                            ({formatRupiah(breakdown?.monthly_overhead_total ?? 0)} ÷{" "}
                                            {recommendation.total_store_production_qty})
                                        </span>
                                        <InfoTooltip
                                            ariaLabel="Info Operasional Bulanan"
                                            content="Total biaya operasional bulanan toko dibagi rata ke seluruh unit produksi toko pada rentang evaluasi."
                                        />
                                    </div>
                                </td>
                                <td className="py-2 px-3 text-right font-mono text-slate-400">
                                    —
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                                    {formatRupiah(overheadCost)}
                                </td>
                                <td className="py-2 px-3 text-right font-mono text-slate-400">
                                    —
                                </td>
                            </tr>
                        </tbody>
                        <tfoot className="bg-slate-50/90 border-t border-slate-200 font-extrabold">
                            <tr>
                                <td className="py-2 px-3 text-slate-900">
                                    TOTAL FULL COST / UNIT
                                </td>
                                <td className="py-2 px-3 text-right font-mono text-slate-500 tabular-nums">
                                    {prevFullCost !== null ? formatRupiah(prevFullCost) : "—"}
                                </td>
                                <td className="py-2 px-3 text-right font-mono text-slate-900 tabular-nums">
                                    {formatRupiah(totalFullCost)}
                                </td>
                                <td
                                    className={`py-2 px-3 text-right font-mono tabular-nums ${
                                        fullCostDelta && fullCostDelta > 0
                                            ? "text-rose-600"
                                            : fullCostDelta && fullCostDelta < 0
                                              ? "text-emerald-600"
                                              : "text-slate-500"
                                    }`}
                                >
                                    {formatSignedRupiah(fullCostDelta)}
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>

            {/* Expandable Detailed Breakdown */}
            <div>
                <button
                    type="button"
                    onClick={() => setShowDetailAccordion((prev) => !prev)}
                    className="h-9 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                >
                    {showDetailAccordion ? <IconChevronUp size={15} /> : <IconChevronDown size={15} />}
                    <span>
                        {showDetailAccordion
                            ? "Sembunyikan Rincian Kategori & Batch"
                            : "Lihat Rincian Kategori & Batch"}
                    </span>
                </button>

                {showDetailAccordion && (
                    <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 space-y-2">
                            <p className="font-extrabold text-slate-800">
                                Sumber Biaya Proses per Batch
                            </p>
                            {directCategories.length > 0 ? (
                                <ul className="space-y-1">
                                    {directCategories.map((c) => (
                                        <li
                                            key={c.expense_category_uid}
                                            className="flex items-center justify-between gap-2 text-[11px]"
                                        >
                                            <span className="text-slate-700">{c.nama}</span>
                                            <span className="font-mono font-semibold text-slate-900">
                                                {formatRupiah(c.per_unit ?? 0)} /unit
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="text-[11px] text-slate-500">
                                    Tidak ada biaya proses batch.
                                </p>
                            )}

                            {directBatches.length > 0 && (
                                <div className="pt-2 border-t border-slate-200/70 space-y-1">
                                    <p className="text-[10px] font-bold uppercase text-slate-400">
                                        Batch Terlibat:
                                    </p>
                                    {directBatches.map((b) => (
                                        <button
                                            key={b.production_uid}
                                            type="button"
                                            onClick={() =>
                                                router.push(
                                                    `/admin/manufacturing/production/${b.production_uid}`,
                                                )
                                            }
                                            className="w-full flex items-center justify-between text-[11px] text-emerald-700 hover:underline py-0.5 cursor-pointer"
                                        >
                                            <span className="font-mono font-semibold inline-flex items-center gap-1">
                                                {b.nomor_produksi} ({b.product_good_qty}/
                                                {b.batch_good_qty} unit)
                                                <IconExternalLink size={11} />
                                            </span>
                                            <span className="font-mono">
                                                {formatRupiah(b.allocated_direct_cost)}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 space-y-2">
                            <p className="font-extrabold text-slate-800">
                                Sumber Biaya Operasional Bulanan
                            </p>
                            {overheadCategories.length > 0 ? (
                                <ul className="space-y-1">
                                    {overheadCategories.map((c) => (
                                        <li
                                            key={c.expense_category_uid}
                                            className="flex items-center justify-between gap-2 text-[11px]"
                                        >
                                            <span className="text-slate-700">{c.nama}</span>
                                            <span className="font-mono font-semibold text-slate-900">
                                                {formatRupiah(c.amount_window ?? 0)}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="text-[11px] text-slate-500">
                                    Belum ada kategori operasional bulanan yang dipetakan.
                                </p>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
