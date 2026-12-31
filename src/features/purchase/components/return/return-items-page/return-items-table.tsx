import { IconDeviceFloppy } from "@tabler/icons-react";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import type { PurchaseItemLocal } from "../../../types";
import { FormProvider, useForm } from "react-hook-form";
import { FormNumberInput } from "@/components/forms/form-number-input";
import { FormSelect } from "@/components/forms/form-select";
import { Scrollable } from "@/components/ui/scrollable";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TruncatedText } from "@/components/ui/truncated-text";
import { ReturnItemMobileCard } from "./return-item-mobile-card";
import { useDeviceResponsive } from "@/hooks/use-device";
import { cn } from "@/lib/utils";

interface ReturnItemsTableProps {
    items: PurchaseItemLocal[];
    isPending: boolean;
    updateItem: (temp_uid: string, updates: Partial<PurchaseItemLocal>) => void;
    returnLimitsMap: Record<string, { sisa: number; nama: string; harga: number }>;
    reasons: { value: string; label: string }[];
    activeItems: PurchaseItemLocal[];
    activeTotalValue: number;
}

export function ReturnItemsTable({
    items,
    isPending,
    updateItem,
    returnLimitsMap,
    reasons,
    activeItems,
    activeTotalValue,
}: ReturnItemsTableProps) {
    const { isMobile } = useDeviceResponsive();

    const methods = useForm({
        values: {
            items: items.map((item) => ({
                kuantitas: item.kuantitas,
                alasan: item.alasan || "damaged",
            })),
        },
    });

    if (items.length === 0) {
        return (
            <div id="ret-items-table" className="border border-dashed border-slate-200 rounded-2xl p-8 text-center bg-white">
                <div className="w-16 h-16 mx-auto mb-4 bg-slate-50 rounded-2xl flex items-center justify-center">
                    <IconDeviceFloppy size={28} className="text-slate-300" />
                </div>
                <p className="text-sm font-bold text-slate-500">Tidak ada barang terdaftar</p>
                <p className="text-xs text-slate-400 mt-1">
                    Penerimaan barang referensi tidak memiliki item untuk diretur.
                </p>
            </div>
        );
    }

    return (
        <TooltipProvider delayDuration={250}>
            <FormProvider {...methods}>
                <div id="ret-items-table" className="space-y-3">
                    {/* ── Mobile Card List View (< 768px) ── */}
                    <div className="block md:hidden space-y-2.5">
                        {items.map((item, idx) => {
                            const limit = returnLimitsMap[item.product_uid];
                            const maxReturnable = limit ? limit.sisa : 0;
                            return (
                                <ReturnItemMobileCard
                                    key={`${item.temp_uid || item.product_uid}-${idx}`}
                                    id={isMobile && idx === 0 ? "ret-item-row-0" : undefined}
                                    item={item}
                                    index={idx}
                                    isPending={isPending}
                                    maxReturnable={maxReturnable}
                                    reasons={reasons}
                                    updateItem={updateItem}
                                />
                            );
                        })}
                    </div>

                    {/* ── Desktop Compact 5-Column Table View (≥ 768px, Zero Horizontal Scroll) ── */}
                    <div className="hidden md:block border border-slate-100 rounded-2xl overflow-hidden shadow-2xs bg-white">
                        <Scrollable orientation="horizontal">
                            <table className="w-full min-w-[580px] table-fixed text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-slate-50/80 border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-400 font-sans">
                                        <th className="px-3 py-2.5">Produk</th>
                                        <th className="px-2 py-2.5 text-right w-24">Harga</th>
                                        <th className="px-2 py-2.5 text-center w-[88px]">Qty Retur</th>
                                        <th className="px-2 py-2.5 w-[152px]">Alasan Retur</th>
                                        <th className="px-3 py-2.5 text-right w-24">Subtotal</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 font-medium">
                                    {items.map((item, idx) => {
                                        const limit = returnLimitsMap[item.product_uid];
                                        const maxReturnable = limit ? limit.sisa : 0;
                                        const subtotal = item.kuantitas * item.harga_estimasi;
                                        const isActive = item.kuantitas > 0;

                                        return (
                                            <tr
                                                key={`${item.temp_uid || item.product_uid}-${idx}`}
                                                id={!isMobile && idx === 0 ? "ret-item-row-0" : undefined}
                                                className={cn(
                                                    "transition-colors",
                                                    isActive
                                                        ? "bg-emerald-50/35 hover:bg-emerald-50/55"
                                                        : "hover:bg-slate-50/60"
                                                )}
                                            >
                                                {/* Produk: Compact 2 lines (Name + Barcode only) */}
                                                <td className="px-3 py-2 overflow-hidden">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <span className="shrink-0 w-5 h-5 rounded-md bg-slate-100 text-slate-500 font-mono text-[10px] font-bold flex items-center justify-center">
                                                            {idx + 1}
                                                        </span>
                                                        <div className="min-w-0 flex-1 leading-tight">
                                                            <TruncatedText
                                                                text={item.nama}
                                                                className="font-bold text-slate-900 text-xs"
                                                            />
                                                            {item.barcode && (
                                                                <span className="font-mono text-[10px] text-slate-400 block truncate mt-0.5">
                                                                    {item.barcode}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Harga: Dedicated unit price column */}
                                                <td className="px-2 py-2 text-right">
                                                    <span className="font-mono text-slate-600 tabular-nums whitespace-nowrap">
                                                        {formatRupiah(item.harga_estimasi)}
                                                    </span>
                                                </td>

                                                {/* Qty Retur: Balanced width for 3-4 digits */}
                                                <td className="px-2 py-2">
                                                    <div className="flex justify-center" title={`Maks. ${maxReturnable} pcs`}>
                                                        <FormNumberInput
                                                            name={`items.${idx}.kuantitas`}
                                                            min={0}
                                                            max={maxReturnable}
                                                            allowDecimal={false}
                                                            onValueChange={(val) => {
                                                                const checkedVal = Math.min(maxReturnable, Math.max(0, val ?? 0));
                                                                updateItem(item.temp_uid, { kuantitas: checkedVal });
                                                            }}
                                                            disabled={isPending}
                                                            className="w-[70px] h-8 px-2 text-center text-xs font-bold text-slate-800 rounded-lg border-slate-200 focus-visible:ring-emerald-400/20 focus-visible:border-emerald-400 tabular-nums"
                                                        />
                                                    </div>
                                                </td>

                                                {/* Alasan Retur */}
                                                <td className="px-2 py-2">
                                                    <FormSelect
                                                        name={`items.${idx}.alasan`}
                                                        options={reasons}
                                                        disabled={isPending || item.kuantitas === 0}
                                                        onChange={(val) => {
                                                            updateItem(item.temp_uid, { alasan: val });
                                                        }}
                                                        size="sm"
                                                    />
                                                </td>

                                                {/* Subtotal */}
                                                <td className="px-3 py-2 text-right">
                                                    <span
                                                        className={cn(
                                                            "font-mono font-bold tabular-nums whitespace-nowrap",
                                                            isActive ? "text-emerald-700" : "text-slate-400"
                                                        )}
                                                    >
                                                        {formatRupiah(subtotal)}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </Scrollable>
                    </div>

                    {/* Table Totals */}
                    <div className="bg-white border border-slate-100 rounded-2xl px-4 py-3.5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shadow-2xs">
                        <div className="flex items-center gap-3 text-xs">
                            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                    Total Barang Retur:
                                </span>
                                <span className="font-extrabold text-slate-800 font-mono">
                                    {activeItems.reduce((acc, i) => acc + i.kuantitas, 0)} pcs
                                </span>
                            </div>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-2.5 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                Total Nominal Retur:
                            </span>
                            <span className="text-base sm:text-lg font-black text-emerald-600 font-mono">
                                {formatRupiah(activeTotalValue)}
                            </span>
                        </div>
                    </div>

                    {/* Auto-save indicator */}
                    <div className="flex items-center gap-1.5 px-3 py-1 text-slate-400">
                        <IconDeviceFloppy size={12} className="text-emerald-500 animate-pulse" />
                        <span className="text-[10px] font-medium">
                            Data disimpan otomatis ke draft lokal sebelum disubmit.
                        </span>
                    </div>
                </div>
            </FormProvider>
        </TooltipProvider>
    );
}
