"use client";

import { memo } from "react";
import { cn } from "@/lib/utils";
import { IconBarcode, IconCategory, IconTag } from "@tabler/icons-react";
import type { OpnameItem } from "../../types";

interface OpnameDetailItemCardProps {
    item: OpnameItem;
    index: number;
    categoryName?: string;
    brandName?: string;
    showClassification?: boolean;
}

export const OpnameDetailItemCard = memo(function OpnameDetailItemCard({
    item,
    index,
    categoryName,
    brandName,
    showClassification = false,
}: OpnameDetailItemCardProps) {
    const name = item.nama || item.product?.nama || `Produk ID: ${item.product_uid}`;
    const barcode = item.barcode || item.product?.barcode || null;
    const stokSistem = Number(item.stok_sistem) || 0;
    const stokFisik = Number(item.stok_fisik) || 0;
    const diff = stokFisik - stokSistem;
    const hasClassification = Boolean(showClassification && (categoryName || brandName));

    return (
        <div className="bg-white border border-slate-200/80 rounded-xl p-2.5 shadow-2xs space-y-2">
            {/* Row 1: Index, Name, Barcode & Diff Badge */}
            <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-1.5 min-w-0 flex-1">
                    <span className="shrink-0 w-5 h-5 rounded-md bg-slate-100 text-slate-600 font-mono text-[10px] font-bold flex items-center justify-center">
                        {index + 1}
                    </span>
                    <div className="min-w-0">
                        <h4 className="text-xs font-bold text-slate-900 line-clamp-1 leading-snug">
                            {name}
                        </h4>
                        {barcode && (
                            <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-slate-400 mt-0.5">
                                <IconBarcode size={11} className="opacity-70 shrink-0" />
                                {barcode}
                            </span>
                        )}
                    </div>
                </div>
                <span
                    className={cn(
                        "font-mono font-bold text-[11px] px-1.5 py-0.5 rounded-md shrink-0 whitespace-nowrap",
                        diff === 0
                            ? "bg-slate-100 text-slate-500"
                            : diff > 0
                              ? "bg-blue-50 text-blue-700 border border-blue-100"
                              : "bg-rose-50 text-rose-700 border border-rose-100"
                    )}
                >
                    {diff > 0 ? `+${diff}` : diff} pcs
                </span>
            </div>

            {/* Row 2: Stock Comparison Strip */}
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 font-mono text-[11px]">
                <span className="text-slate-500">
                    Sistem: <strong className="text-slate-700">{stokSistem} pcs</strong>
                </span>
                <span className="text-slate-500">
                    Fisik: <strong className="text-slate-900">{stokFisik} pcs</strong>
                </span>
            </div>

            {/* Row 3: Alasan Selisih (only when present) */}
            {item.alasan && (
                <p className="text-[11px] text-slate-600 italic bg-slate-50 rounded-lg px-2 py-1 leading-relaxed">
                    {item.alasan}
                </p>
            )}

            {/* Row 4: Optional Kategori & Brand chips (after stock & alasan) */}
            {hasClassification && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-50">
                    {categoryName && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-600 bg-slate-50 border border-slate-200/70 px-1.5 py-0.5 rounded-md">
                            <IconCategory size={11} className="text-slate-400 shrink-0" />
                            <span>{categoryName}</span>
                        </span>
                    )}
                    {brandName && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-600 bg-slate-50 border border-slate-200/70 px-1.5 py-0.5 rounded-md">
                            <IconTag size={11} className="text-slate-400 shrink-0" />
                            <span>{brandName}</span>
                        </span>
                    )}
                </div>
            )}
        </div>
    );
});
