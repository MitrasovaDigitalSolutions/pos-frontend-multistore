"use client";

import { useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { hasRole, hasPermission } from "@/constants/roles";
import { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { IconPlus, IconAward } from "@tabler/icons-react";
import type { Member } from "../types";
import { DataTable } from "@/components/ui/data-table";
import { DataTableActionButton } from "@/components/ui/data-table-actions";
import { TruncatedText } from "@/components/ui/truncated-text";
import { useDeleteMember } from "../api/members-api";
import { toast } from "sonner";
import { useSettingsStore } from "@/stores/settings-store";
import { useMembersTutorialStore } from "@/stores/members-tutorial-store";

interface MemberListProps {
    members: Member[];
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
    onEdit: (member: Member) => void;
    onAdjustPoints: (member: Member) => void;
    onAddClick: () => void;
    isLoading?: boolean;
    isFetching?: boolean;
    filterElement?: React.ReactNode;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
    onSortChange?: (sortBy: string | undefined, sortOrder: "asc" | "desc" | undefined) => void;
    // Tutorial-controlled confirm state
    externalConfirmOpen?: boolean;
    onExternalConfirmChange?: (open: boolean) => void;
    externalMemberToDelete?: Member | null;
}

export function MemberList({
    members,
    meta,
    page,
    perPage,
    onPageChange,
    onPerPageChange,
    onEdit,
    onAdjustPoints,
    onAddClick,
    isLoading = false,
    isFetching = false,
    filterElement,
    sortBy,
    sortOrder,
    onSortChange,
    externalConfirmOpen,
    onExternalConfirmChange,
    externalMemberToDelete,
}: MemberListProps) {
    const { data: session } = useSession();
    const userRoles = session?.user?.roles || [];
    const userPermissions = session?.user?.permissions || [];
    const hasManageMembers =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_members");

    const getSetting = useSettingsStore((state) => state.getSetting);
    const pointSystemEnabled = getSetting("point_system_enabled", "true") === "true";
    // ponytail: force-show adjust-points action while tutorial runs so the flow works even when point system is disabled
    const isTutorialRunning = useMembersTutorialStore((state) => state.isRunning);

    const deleteMember = useDeleteMember();
    const [internalConfirmOpen, setInternalConfirmOpen] = useState(false);
    const [internalMemberToDelete, setInternalMemberToDelete] = useState<Member | null>(null);

    // Use external state when provided (for tutorial), otherwise internal
    const isConfirmOpen = externalConfirmOpen ?? internalConfirmOpen;
    const setIsConfirmOpen = onExternalConfirmChange ?? setInternalConfirmOpen;
    const memberToDelete = externalMemberToDelete ?? internalMemberToDelete;

    const handleDelete = (m: Member) => {
        setInternalMemberToDelete(m);
        setIsConfirmOpen(true);
    };

    const handleConfirmDelete = () => {
        if (!memberToDelete) return;
        deleteMember.mutate(memberToDelete.uid, {
            onSuccess: () => {
                toast.success(`Member "${memberToDelete.nama}" berhasil dihapus.`);
                setIsConfirmOpen(false);
                setInternalMemberToDelete(null);
            },
            onError: (err) => {
                toast.error(err.message || "Gagal menghapus member.");
            },
        });
    };

    const columns = useMemo<ColumnDef<Member>[]>(
        () => {
            const baseColumns: ColumnDef<Member>[] = [
                {
                    accessorKey: "kode",
                    header: "Kode Member",
                    cell: ({ row }) => (
                        <span className="font-mono font-bold text-slate-700 text-xs">
                            {row.original.kode}
                        </span>
                    ),
                    size: 150,
                },
                {
                    accessorKey: "nama",
                    header: "Nama Member",
                    cell: ({ row }) => (
                        <TruncatedText
                            text={row.original.nama}
                            className="font-bold text-slate-900 text-xs"
                        />
                    ),
                    size: 220,
                },
                {
                    accessorKey: "nomor_telepon",
                    header: "No. Telepon",
                    cell: ({ row }) => (
                        <span className="text-slate-500 text-xs">
                            {row.original.nomor_telepon || "-"}
                        </span>
                    ),
                    size: 150,
                },
                {
                    accessorKey: "email",
                    header: "Email",
                    cell: ({ row }) => (
                        <TruncatedText
                            text={row.original.email}
                            className="text-slate-500 text-xs"
                        />
                    ),
                    size: 200,
                },
            ];

            if (pointSystemEnabled) {
                baseColumns.push({
                    accessorKey: "poin",
                    header: "Poin",
                    cell: ({ row }) => (
                        <span className="font-bold text-emerald-600 text-xs">
                            {row.original.poin.toLocaleString("id-ID")}
                        </span>
                    ),
                    size: 100,
                });
            }

            baseColumns.push({
                accessorKey: "status",
                header: "Status",
                enableSorting: false,
                meta: {
                    headerClassName: "text-center",
                    cellClassName: "text-center",
                },
                cell: ({ row }) => {
                    const m = row.original;
                    return (
                        <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${m.status === "active"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-rose-50 text-rose-700 border-rose-200"
                                }`}
                        >
                            {m.status === "active" ? "Aktif" : "Nonaktif"}
                        </span>
                    );
                },
                size: 100,
            });

            return baseColumns;
        },
        [pointSystemEnabled],
    );

    return (
        <section className="bg-white border border-slate-100 rounded-2xl shadow-sm p-6 space-y-2">
            <div className="flex justify-between items-center border-b border-slate-50 pb-4">
                <div>
                    <h3 className="text-sm font-bold text-slate-900">
                        Daftar Member / Pelanggan
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                        Daftar member terdaftar untuk program poin loyalitas pelanggan.
                    </p>
                </div>
                {hasManageMembers && (
                    <Button
                        id="btn-tambah-member"
                        onClick={onAddClick}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 rounded-xl flex gap-1.5 cursor-pointer border-none"
                    >
                        <IconPlus size={16} /> Tambah Member
                    </Button>
                )}
            </div>

            {filterElement}

            <DataTable
                columns={columns}
                data={members}
                isLoading={isLoading}
                isFetching={isFetching}
                emptyMessage="Tidak ada data member ditemukan."
                page={page}
                perPage={perPage}
                onPageChange={onPageChange}
                onPerPageChange={onPerPageChange}
                meta={meta}
                entityName="member"
                sortBy={sortBy}
                sortOrder={sortOrder}
                onSortChange={onSortChange}
                virtualize={true}
                estimateRowHeight={44}
                onEdit={hasManageMembers ? onEdit : undefined}
                onDelete={hasManageMembers ? handleDelete : undefined}
                extraActions={hasManageMembers && (pointSystemEnabled || isTutorialRunning) ? (member) => (
                    <DataTableActionButton
                        variant="emerald"
                        className="table-action-adjust-points"
                        onClick={() => onAdjustPoints(member)}
                        tooltip="Sesuaikan Poin"
                    >
                        <IconAward size={16} />
                    </DataTableActionButton>
                ) : undefined}
            />

            <ConfirmDialog
                open={isConfirmOpen}
                onOpenChange={setIsConfirmOpen}
                title="Hapus Member"
                description={
                    memberToDelete ? (
                        <span>
                            Apakah Anda yakin ingin menghapus member{" "}
                            <strong className="font-semibold text-slate-900">
                                {memberToDelete.nama}
                            </strong>
                            ? Tindakan ini tidak dapat dibatalkan.
                        </span>
                    ) : (
                        "Apakah Anda yakin ingin menghapus member ini?"
                    )
                }
                confirmText="Ya, Hapus"
                cancelText="Batal"
                onConfirm={handleConfirmDelete}
                isLoading={deleteMember.isPending}
                variant="danger"
            />
        </section>
    );
}
