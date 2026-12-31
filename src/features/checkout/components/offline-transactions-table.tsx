"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { IconCash, IconCheck, IconReceipt } from "@tabler/icons-react";
import { DataTable } from "@/components/ui/data-table";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { cn } from "@/lib/utils";
import { getOfflineRecordDisplay } from "@/features/checkout/constants/offline-transaction-constants";
import type { OfflineRecord } from "./offline-transactions-dialog";
import { OfflineTransactionCard } from "./offline-transaction-card";

interface OfflineTransactionsTableProps {
    records: OfflineRecord[];
    isLoading: boolean;
    selectedUids: Set<string>;
    syncableRecords: OfflineRecord[];
    isAllSelected: boolean;
    onSelectAllToggle: () => void;
    onRowSelectToggle: (uid: string) => void;
    onDeleteClick: (record: OfflineRecord) => void;
}

export function OfflineTransactionsTable({
    records,
    isLoading,
    selectedUids,
    syncableRecords,
    isAllSelected,
    onSelectAllToggle,
    onRowSelectToggle,
    onDeleteClick,
}: OfflineTransactionsTableProps) {
    const columns = useMemo<ColumnDef<OfflineRecord, unknown>[]>(
        () => [
            {
                id: "select",
                enableSorting: false,
                size: 44,
                meta: {
                    headerClassName: "text-center px-2",
                    cellClassName: "text-center px-2",
                },
                header: () =>
                    syncableRecords.length > 0 ? (
                        <input
                            type="checkbox"
                            className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                            checked={isAllSelected}
                            onChange={onSelectAllToggle}
                            title={isAllSelected ? "Batal Pilih Semua" : "Pilih Semua"}
                            aria-label={isAllSelected ? "Batal Pilih Semua" : "Pilih Semua"}
                        />
                    ) : null,
                cell: ({ row }) => {
                    const record = row.original;
                    const isSyncable = record.status === "pending" || record.status === "failed";
                    const isChecked = selectedUids.has(record.uid);

                    if (!isSyncable) {
                        return <IconCheck size={14} className="text-emerald-500 mx-auto" />;
                    }

                    return (
                        <input
                            type="checkbox"
                            className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                            checked={isChecked}
                            onChange={() => onRowSelectToggle(record.uid)}
                            aria-label={`Pilih transaksi ${record.uid.slice(0, 8)}`}
                        />
                    );
                },
            },
            {
                id: "type",
                header: "Tipe",
                enableSorting: false,
                size: 96,
                cell: ({ row }) => {
                    const isDebtPayment = row.original.recordType === "debt_payment";
                    return isDebtPayment ? (
                        <span className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-full border bg-violet-50 text-violet-700 border-violet-200">
                            <IconReceipt size={10} />
                            Hutang
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-full border bg-sky-50 text-sky-700 border-sky-200">
                            <IconCash size={10} />
                            Penjualan
                        </span>
                    );
                },
            },
            {
                accessorKey: "timestamp",
                header: "Waktu",
                size: 108,
                cell: ({ row }) => {
                    const { date, time } = getOfflineRecordDisplay(row.original);
                    return (
                        <div className="flex flex-col">
                            <span className="text-[11px] font-bold text-slate-700 tabular-nums">
                                {time}
                            </span>
                            <span className="text-[9px] text-slate-400">{date}</span>
                        </div>
                    );
                },
            },
            {
                accessorKey: "uid",
                header: "UID",
                enableSorting: false,
                size: 92,
                cell: ({ row }) => (
                    <span
                        className="font-mono text-[10px] text-slate-500 block max-w-[80px] truncate"
                        title={row.original.uid}
                    >
                        {row.original.uid.slice(0, 8)}…
                    </span>
                ),
            },
            {
                id: "payment",
                header: "Metode",
                enableSorting: false,
                size: 104,
                cell: ({ row }) => {
                    const { payment } = getOfflineRecordDisplay(row.original);
                    const PayIcon = payment.icon;
                    return (
                        <div className="flex items-center gap-1">
                            <PayIcon size={13} className="text-slate-400 shrink-0" />
                            <span className="text-[11px] font-semibold text-slate-700">
                                {payment.label}
                            </span>
                        </div>
                    );
                },
            },
            {
                id: "total",
                header: "Total",
                enableSorting: false,
                size: 112,
                cell: ({ row }) => {
                    const { displayTotal } = getOfflineRecordDisplay(row.original);
                    return (
                        <span className="text-[11px] font-bold text-slate-800 tabular-nums">
                            {formatRupiah(displayTotal)}
                        </span>
                    );
                },
            },
            {
                id: "detail",
                header: "Detail",
                enableSorting: false,
                size: 120,
                cell: ({ row }) => {
                    const { detailContent } = getOfflineRecordDisplay(row.original);
                    return (
                        <span className="text-[11px] text-slate-600 block max-w-[110px] truncate">
                            {detailContent}
                        </span>
                    );
                },
            },
            {
                accessorKey: "status",
                header: "Status",
                enableSorting: false,
                size: 136,
                cell: ({ row }) => {
                    const record = row.original;
                    const { statusConfig } = getOfflineRecordDisplay(record);
                    const StatusIcon = statusConfig.icon;
                    return (
                        <div className="space-y-0.5">
                            <span
                                className={cn(
                                    "inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-full border",
                                    statusConfig.badgeClass
                                )}
                            >
                                <StatusIcon size={10} />
                                {statusConfig.label}
                            </span>
                            {record.status === "failed" && record.errorMessage && (
                                <div
                                    className="text-[9px] text-rose-500 max-w-[124px] truncate"
                                    title={record.errorMessage}
                                >
                                    {record.errorMessage}
                                </div>
                            )}
                        </div>
                    );
                },
            },
        ],
        [isAllSelected, onRowSelectToggle, onSelectAllToggle, selectedUids, syncableRecords.length]
    );

    const toolbarActions =
        syncableRecords.length > 0 ? (
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer select-none min-h-8">
                <input
                    type="checkbox"
                    className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    checked={isAllSelected}
                    onChange={onSelectAllToggle}
                />
                <span>
                    Pilih Semua ({selectedUids.size}/{syncableRecords.length})
                </span>
            </label>
        ) : (
            <span className="text-[11px] font-semibold text-slate-400">
                {records.length} catatan
            </span>
        );

    return (
        <DataTable
            columns={columns}
            data={records}
            isLoading={isLoading}
            showViewToggle={true}
            virtualize={false}
            emptyMessage="Belum ada transaksi offline."
            className="max-h-[340px]"
            gridClassName="grid-cols-1 sm:grid-cols-2 gap-2.5 p-2.5"
            extraToolbarActions={toolbarActions}
            onDelete={onDeleteClick}
            getRowClassName={(row) =>
                cn(
                    selectedUids.has(row.uid) && "bg-emerald-50/40",
                    row.status === "synced" && "opacity-80"
                )
            }
            renderCardItem={(row) => (
                <OfflineTransactionCard
                    record={row.original}
                    isChecked={selectedUids.has(row.original.uid)}
                    onToggleSelect={onRowSelectToggle}
                    onDeleteClick={onDeleteClick}
                />
            )}
        />
    );
}
