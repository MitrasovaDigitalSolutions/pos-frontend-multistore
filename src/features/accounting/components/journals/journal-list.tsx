"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable } from "@/components/ui/data-table";
import { TruncatedText } from "@/components/ui/truncated-text";
import { hasPermission, hasRole } from "@/constants/roles";
import { IconPlus } from "@tabler/icons-react";
import { ColumnDef } from "@tanstack/react-table";
import { formatDate } from "@/lib/date-utils";
import { useSession } from "next-auth/react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useDeleteManualJournal } from "../../api/manual-journal-api";
import type { ManualJournal } from "../../types/manual-journal";

interface JournalListProps {
    journals: ManualJournal[];
    meta?: {
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
    };
    page: number;
    perPage: number;
    onPageChange: (page: number) => void;
    onPerPageChange: (perPage: number) => void;
    onView: (journal: ManualJournal) => void;
    onEdit: (journal: ManualJournal) => void;
    onAddClick: () => void;
    isLoading?: boolean;
    isFetching?: boolean;
    filterElement?: React.ReactNode;
}

export function JournalList({
    journals,
    meta,
    page,
    perPage,
    onPageChange,
    onPerPageChange,
    onView,
    onEdit,
    onAddClick,
    isLoading = false,
    isFetching = false,
    filterElement,
}: JournalListProps) {
    const { data: session } = useSession();
    const userRoles = session?.user?.roles || [];
    const userPermissions = session?.user?.permissions || [];

    const canManageJournals =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_manual_journals");

    const voidMutation = useDeleteManualJournal();
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [journalToVoid, setJournalToVoid] = useState<ManualJournal | null>(null);

    const handleVoidClick = (j: ManualJournal) => {
        setJournalToVoid(j);
        setIsConfirmOpen(true);
    };

    const handleConfirmVoid = () => {
        if (!journalToVoid || voidMutation.isPending) return;
        voidMutation.mutate(journalToVoid.uid, {
            onSuccess: () => {
                toast.success(`Jurnal "${journalToVoid.reference_number}" berhasil dibatalkan (voided).`);
                setIsConfirmOpen(false);
                setJournalToVoid(null);
            },
            onError: (err) => {
                toast.error(err.message || "Gagal membatalkan jurnal.");
            },
        });
    };

    const statusBadgeStyles: Record<ManualJournal["status"], string> = {
        draft: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-900/30 dark:text-slate-400 dark:border-slate-800",
        posted: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/50",
        voided: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/50",
    };

    const statusLabelMap: Record<ManualJournal["status"], string> = {
        draft: "Draft",
        posted: "Posted",
        voided: "Voided (Batal)",
    };

    const columns = useMemo<ColumnDef<ManualJournal>[]>(
        () => [
            {
                accessorKey: "reference_number",
                header: "No. Referensi",
                cell: ({ row }) => (
                    <span className="font-mono font-bold text-slate-800 text-xs whitespace-nowrap">
                        {row.original.reference_number}
                    </span>
                ),
                size: 160,
            },
            {
                accessorKey: "transaction_date",
                header: "Tanggal",
                cell: ({ row }) => {
                    return (
                        <span className="text-slate-600 text-xs whitespace-nowrap">
                            {formatDate(row.original.transaction_date, "dd MMM yyyy") || "-"}
                        </span>
                    );
                },
                size: 130,
            },
            {
                accessorKey: "description",
                header: "Keterangan",
                cell: ({ row }) => (
                    <TruncatedText
                        text={row.original.description}
                        className="text-slate-800 text-xs"
                    />
                ),
                size: 300,
            },
            {
                accessorKey: "creator.name",
                header: "Pembuat",
                cell: ({ row }) => (
                    <TruncatedText
                        text={row.original.creator?.name || row.original.creator?.username}
                        className="text-slate-500 text-xs"
                    />
                ),
                size: 150,
            },
            {
                accessorKey: "status",
                header: "Status",
                cell: ({ row }) => {
                    const status = row.original.status;
                    return (
                        <Badge
                            className={`${statusBadgeStyles[status]} px-2 py-0.5 border text-[10px] font-semibold`}
                            variant="outline"
                        >
                            {statusLabelMap[status]}
                        </Badge>
                    );
                },
                size: 120,
            },
        ],
        // eslint-disable-next-line react-hooks/exhaustive-deps
        []
    );

    return (
        <section className="bg-white border border-slate-100 rounded-2xl shadow-sm p-6 space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-50 pb-4">
                <div>
                    <h3 className="text-sm font-bold text-slate-900">
                        List Jurnal Manual
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                        Daftar riwayat jurnal transaksi manual keuangan perusahaan Anda.
                    </p>
                </div>
                {canManageJournals && (
                    <Button
                        id="btn-buat-jurnal"
                        onClick={onAddClick}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 rounded-xl flex gap-1.5 cursor-pointer"
                    >
                        <IconPlus size={16} /> Buat Jurnal Baru
                    </Button>
                )}
            </div>

            {filterElement}

            <div id="journal-table">
                <DataTable
                    viewActionClassName="journal-action-view"
                    columns={columns}
                    data={journals}
                    isLoading={isLoading}
                    isFetching={isFetching}
                    emptyMessage="Tidak ada data jurnal manual ditemukan."
                    page={page}
                    perPage={perPage}
                    onPageChange={onPageChange}
                    onPerPageChange={onPerPageChange}
                    meta={meta}
                    entityName="jurnal manual"
                    virtualize={true}
                    estimateRowHeight={44}
                    // Custom action overrides so that we can pass details, drafts edit, and custom void dialog
                    hideEdit={(row) => !canManageJournals || row.status !== "draft"}
                    hideDelete={(row) => !canManageJournals || row.status === "voided"}
                    onEdit={canManageJournals ? onEdit : undefined}
                    onDelete={canManageJournals ? handleVoidClick : undefined}
                    onView={onView}
                />
            </div>

            <ConfirmDialog
                open={isConfirmOpen}
                onOpenChange={setIsConfirmOpen}
                title="Batalkan Jurnal Manual (Void)"
                description={
                    journalToVoid ? (
                        <span>
                            Apakah Anda yakin ingin membatalkan jurnal{" "}
                            <strong className="font-semibold text-slate-900">
                                {journalToVoid.reference_number}
                            </strong>
                            ? Tindakan ini akan mengubah status jurnal menjadi voided (batal) dan tidak dapat dibalikkan kembali.
                        </span>
                    ) : (
                        "Apakah Anda yakin ingin membatalkan jurnal ini?"
                    )
                }
                onConfirm={handleConfirmVoid}
                confirmText="Ya, Batalkan Jurnal"
                cancelText="Kembali"
                isLoading={voidMutation.isPending}
            />
        </section>
    );
}
