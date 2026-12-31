"use client";

import { IconCash, IconCheck, IconReceipt, IconTrash } from "@tabler/icons-react";
import { DataTableActionButton } from "@/components/ui/data-table-actions";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { cn } from "@/lib/utils";
import { getOfflineRecordDisplay } from "@/features/checkout/constants/offline-transaction-constants";
import type { OfflineRecord } from "./offline-transactions-dialog";

interface OfflineTransactionCardProps {
    record: OfflineRecord;
    isChecked: boolean;
    onToggleSelect: (uid: string) => void;
    onDeleteClick: (record: OfflineRecord) => void;
}

export function OfflineTransactionCard({
    record,
    isChecked,
    onToggleSelect,
    onDeleteClick,
}: OfflineTransactionCardProps) {
    const {
        isDebtPayment,
        isSyncable,
        statusConfig,
        payment,
        displayTotal,
        detailContent,
        date,
        time,
    } = getOfflineRecordDisplay(record);

    const StatusIcon = statusConfig.icon;
    const PayIcon = payment.icon;

    return (
        <div
            onClick={() => isSyncable && onToggleSelect(record.uid)}
            className={cn(
                "rounded-xl border p-3 bg-white transition-colors space-y-2 shadow-2xs",
                isSyncable ? "cursor-pointer active:scale-[0.99]" : "opacity-85",
                isChecked
                    ? "border-emerald-400 bg-emerald-50/40"
                    : "border-slate-200/80 hover:border-slate-300"
            )}
        >
            {/* Top row: Select + Type + Status + Delete */}
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <div
                        className="min-w-7 min-h-7 flex items-center justify-center shrink-0"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {isSyncable ? (
                            <input
                                type="checkbox"
                                className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                checked={isChecked}
                                onChange={() => onToggleSelect(record.uid)}
                                aria-label={`Pilih transaksi ${record.uid.slice(0, 8)}`}
                            />
                        ) : (
                            <IconCheck size={15} className="text-emerald-500" />
                        )}
                    </div>

                    {isDebtPayment ? (
                        <span className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-wide px-1.5 py-0.5 rounded-full border bg-violet-50 text-violet-700 border-violet-200">
                            <IconReceipt size={10} />
                            Hutang
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-wide px-1.5 py-0.5 rounded-full border bg-sky-50 text-sky-700 border-sky-200">
                            <IconCash size={10} />
                            Penjualan
                        </span>
                    )}

                    <span
                        className={cn(
                            "inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-wide px-1.5 py-0.5 rounded-full border",
                            statusConfig.badgeClass
                        )}
                    >
                        <StatusIcon size={10} />
                        {statusConfig.label}
                    </span>
                </div>

                <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                    <DataTableActionButton
                        variant="rose"
                        onClick={() => onDeleteClick(record)}
                        tooltip="Hapus"
                        className="h-9 w-9 sm:h-8 sm:w-8"
                    >
                        <IconTrash size={14} />
                    </DataTableActionButton>
                </div>
            </div>

            {/* Middle row: Total + Payment & Detail */}
            <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="text-sm font-black tabular-nums text-slate-900 shrink-0">
                    {formatRupiah(displayTotal)}
                </span>
                <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 min-w-0">
                    <PayIcon size={13} className="text-slate-400 shrink-0" />
                    <span className="shrink-0">{payment.label}</span>
                    <span className="text-slate-300 shrink-0">·</span>
                    <span className="truncate">{detailContent}</span>
                </div>
            </div>

            {/* Bottom row: Timestamp + UID */}
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 text-[10px] text-slate-400">
                <span className="font-medium tabular-nums truncate">
                    {time} · {date}
                </span>
                <span className="font-mono shrink-0" title={record.uid}>
                    {record.uid.slice(0, 8)}…
                </span>
            </div>

            {/* Conditional error message */}
            {record.status === "failed" && record.errorMessage && (
                <div
                    className="text-[10px] text-rose-600 bg-rose-50 border border-rose-100 rounded-lg px-2 py-1 line-clamp-2"
                    title={record.errorMessage}
                >
                    {record.errorMessage}
                </div>
            )}
        </div>
    );
}
