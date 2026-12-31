"use client";

import { IconCheck, IconInfoCircle, IconSend, IconX } from "@tabler/icons-react";
import { AppButton } from "@/components/shared/app-button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TruncatedText } from "@/components/ui/truncated-text";

interface RequestTransferSummaryCardProps {
  storeName?: string;
  supplierName?: string;
  catalogName?: string;
  totalJenis: number;
  totalQty: number;
  onSubmit: () => void;
  isPending: boolean;
  canSubmit: boolean;
}

export function RequestTransferSummaryCard({
  storeName,
  supplierName,
  catalogName,
  totalJenis,
  totalQty,
  onSubmit,
  isPending,
  canSubmit,
}: RequestTransferSummaryCardProps) {
  const isStoreValid = !!storeName;
  const isItemsValid = totalJenis > 0 && totalQty > 0;

  return (
    <TooltipProvider delayDuration={250}>
      <div id="req-summary-card" className="bg-white border border-slate-100 rounded-2xl shadow-2xs p-4 sm:p-5 space-y-4 lg:sticky lg:top-20">
        <h3 className="font-bold text-sm text-slate-900 border-b border-slate-50 pb-2.5">
          Ringkasan Request Transfer
        </h3>

        {/* Summary Stats */}
        <div className="space-y-2.5 text-xs">
          <div className="flex justify-between items-center gap-3 text-slate-600 min-w-0">
            <span className="shrink-0">Tujuan Request:</span>
            <TruncatedText
              text={storeName || "Belum dipilih"}
              align="end"
              className={`text-right ${isStoreValid ? "font-bold text-slate-900" : "font-bold text-amber-600 italic"}`}
            />
          </div>
          <div className="flex justify-between items-center gap-3 text-slate-600 min-w-0">
            <span className="shrink-0">Supplier:</span>
            <TruncatedText
              text={supplierName || "Tanpa supplier"}
              align="end"
              className="font-semibold text-slate-700 text-right"
            />
          </div>
          <div className="flex justify-between items-center gap-3 text-slate-600 min-w-0">
            <span className="shrink-0">Katalog Sales:</span>
            <TruncatedText
              text={catalogName || "Tanpa katalog"}
              align="end"
              className="font-semibold text-slate-700 text-right"
            />
          </div>
          <div className="flex justify-between items-center gap-3 text-slate-600 pt-2 border-t border-slate-100">
            <span className="shrink-0">Jenis Barang:</span>
            <span className="font-bold text-slate-900 shrink-0">{totalJenis} SKU</span>
          </div>
          <div className="flex justify-between items-center gap-3 text-slate-600">
            <span className="shrink-0">Total Kuantitas:</span>
            <span className="font-black text-slate-900 text-sm shrink-0">{totalQty} unit</span>
          </div>
        </div>

      {/* Checklist validation */}
      <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 space-y-2 text-[11px]">
        <span className="font-bold text-slate-500 uppercase text-[9px] tracking-wider block">
          Checklist Persyaratan:
        </span>

        {/* 1. Toko Tujuan Request dipilih (Wajib) */}
        <div className="flex items-center gap-2">
          {isStoreValid ? (
            <IconCheck size={14} className="text-emerald-600 shrink-0" />
          ) : (
            <IconX size={14} className="text-rose-500 shrink-0" />
          )}
          <span className={isStoreValid ? "text-slate-700 font-semibold" : "text-slate-400"}>
            Toko tujuan request dipilih
          </span>
        </div>

        {/* 2. Minimal 1 barang dengan kuantitas > 0 (Wajib) */}
        <div className="flex items-center gap-2">
          {isItemsValid ? (
            <IconCheck size={14} className="text-emerald-600 shrink-0" />
          ) : (
            <IconX size={14} className="text-rose-500 shrink-0" />
          )}
          <span className={isItemsValid ? "text-slate-700 font-semibold" : "text-slate-400"}>
            Minimal 1 barang dengan kuantitas &gt; 0
          </span>
        </div>
      </div>

      {/* Info Notice */}
      <div className="p-3 bg-emerald-50/70 border border-emerald-100/80 rounded-xl text-emerald-800 text-[11px] space-y-1">
        <div className="flex items-center gap-1.5 font-bold text-emerald-900">
          <IconInfoCircle size={14} className="shrink-0 text-emerald-600" />
          <span>Informasi Request Transfer:</span>
        </div>
        <p className="text-[10px] leading-relaxed text-emerald-800">
          Permintaan akan dikirimkan ke toko sumber yang dipilih. Item dengan kuantitas 0 akan diabaikan secara otomatis saat pengiriman.
        </p>
      </div>

      {/* Submit CTA Button */}
      <AppButton
        id="req-submit-btn"
        onClick={onSubmit}
        disabled={isPending || !canSubmit}
        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-10 rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-2xs transition-all"
      >
        <IconSend size={16} />
        <span>{isPending ? "Mengirim..." : "Kirim Request Transfer"}</span>
      </AppButton>
    </div>
    </TooltipProvider>
  );
}
