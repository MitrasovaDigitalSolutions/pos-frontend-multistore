"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable, DataTableActionButton } from "@/components/ui/data-table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { IconTrendingDown, IconReceiptRefund } from "@tabler/icons-react";
import { toast } from "sonner";
import { useDeleteAsset } from "../../api/assets-api";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { formatDate, formatToReadableDate } from "@/lib/date-utils";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import type { Asset } from "../../types";

interface AssetTableProps {
    assets: Asset[];
    canManage?: boolean;
    page?: number;
    perPage?: number;
    meta?: {
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
    };
    onPageChange?: (page: number) => void;
    onPerPageChange?: (perPage: number) => void;
    onDetail: (asset: Asset) => void;
    onDepreciate: (asset: Asset) => void;
    onSell?: (asset: Asset) => void;
    onEdit: (asset: Asset) => void;
    isLoading?: boolean;
    isFetching?: boolean;
    onRefetch?: () => void;
    isConfirmOpen?: boolean;
    onConfirmOpenChange?: (open: boolean) => void;
    assetToDelete?: Asset | null;
    onAssetToDeleteChange?: (asset: Asset | null) => void;
}

export function AssetTable({
    assets,
    canManage = true,
    page,
    perPage,
    meta,
    onPageChange,
    onPerPageChange,
    onDetail,
    onDepreciate,
    onSell,
    onEdit,
    isLoading = false,
    isFetching = false,
    isConfirmOpen: externalIsConfirmOpen,
    onConfirmOpenChange,
    assetToDelete: externalAssetToDelete,
    onAssetToDeleteChange,
}: AssetTableProps) {
    const deleteAsset = useDeleteAsset();
    const [internalIsConfirmOpen, setInternalIsConfirmOpen] = useState<boolean>(false);
    const [internalAssetToDelete, setInternalAssetToDelete] = useState<Asset | null>(null);

    const isConfirmOpen = externalIsConfirmOpen ?? internalIsConfirmOpen;
    const setIsConfirmOpen = onConfirmOpenChange ?? setInternalIsConfirmOpen;
    const assetToDelete = externalAssetToDelete ?? internalAssetToDelete;
    const setAssetToDelete = onAssetToDeleteChange ?? setInternalAssetToDelete;

    const handleDelete = (asset: Asset) => {
        if (asset.status === "dijual") {
            toast.error("Aset yang sudah dijual tidak dapat dihapus.");
            return;
        }
        if (asset.can_delete === false) {
            toast.error("Aset ini tidak dapat dihapus.");
            return;
        }
        setAssetToDelete(asset);
        setIsConfirmOpen(true);
    };

    const handleConfirmDelete = () => {
        if (!assetToDelete || deleteAsset.isPending) return;
        deleteAsset.mutate(assetToDelete.uid, {
            onSuccess: () => {
                toast.success(`Data aset '${assetToDelete.nama}' berhasil dihapus.`);
                setIsConfirmOpen(false);
                setAssetToDelete(null);
            },
            onError: (err) => {
                toast.error(err.message || "Gagal menghapus data aset.");
            },
        });
    };

    const columns: ColumnDef<Asset>[] = useMemo(
        () => [
            {
                accessorKey: "nomor_aset",
                header: "No. Aset",
                size: 130,
                cell: ({ row }) => {
                    const nomorAset = row.original.nomor_aset;
                    const kodeAset = row.original.kode_aset;

                    return (
                        <div className="space-y-0.5 max-w-[120px]">
                            <TooltipProvider delayDuration={150}>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100 block truncate cursor-default">
                                            {nomorAset}
                                        </span>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="text-xs">
                                        <p className="font-mono font-bold">{nomorAset}</p>
                                        {kodeAset && (
                                            <p className="text-[11px] text-slate-300 font-normal">
                                                SN: {kodeAset}
                                            </p>
                                        )}
                                    </TooltipContent>
                                </Tooltip>
                            </TooltipProvider>

                            {kodeAset && (
                                <span
                                    className="text-[10px] text-slate-400 font-mono block truncate"
                                    title={`SN: ${kodeAset}`}
                                >
                                    SN: {kodeAset}
                                </span>
                            )}
                        </div>
                    );
                },
            },
            {
                accessorKey: "nama",
                header: "Nama Aset & Kategori",
                size: 220,
                cell: ({ row }) => (
                    <div className="space-y-0.5 max-w-[200px] sm:max-w-[220px]">
                        <div
                            className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate"
                            title={row.original.nama}
                        >
                            {row.original.nama}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
                            <span className="font-medium text-indigo-600 dark:text-indigo-400 truncate max-w-[110px]">
                                {row.original.category?.nama || "-"}
                            </span>
                            <span>•</span>
                            <span className="capitalize shrink-0">
                                {row.original.sumber_perolehan === "kas"
                                    ? "Kas/Bank"
                                    : row.original.sumber_perolehan === "existing"
                                        ? "Jurnal Lama"
                                        : "Non-Kas"}
                            </span>
                        </div>
                    </div>
                ),
            },
            {
                accessorKey: "tanggal_perolehan",
                header: "Tgl Perolehan",
                size: 110,
                cell: ({ row }) => {
                    const rawDate = row.original.tanggal_perolehan;
                    const shortDate = rawDate ? formatDate(rawDate, "dd MMM yyyy") : "-";
                    const fullDate = rawDate ? formatToReadableDate(rawDate) : "-";

                    return (
                        <TooltipProvider delayDuration={150}>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <span className="text-xs text-slate-600 dark:text-slate-400 font-medium whitespace-nowrap truncate block cursor-default">
                                        {shortDate}
                                    </span>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="text-xs font-medium">
                                    {fullDate}
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    );
                },
            },
            {
                accessorKey: "harga_perolehan",
                header: "Harga Perolehan",
                size: 130,
                cell: ({ row }) => (
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        {formatRupiah(Number(row.original.harga_perolehan) || 0)}
                    </span>
                ),
            },
            {
                accessorKey: "total_penyusutan",
                header: "Akumulasi Susut",
                size: 130,
                cell: ({ row }) => (
                    <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                        {formatRupiah(Number(row.original.total_penyusutan) || 0)}
                    </span>
                ),
            },
            {
                accessorKey: "nilai_buku",
                header: "Nilai Buku",
                size: 130,
                cell: ({ row }) => (
                    <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                        {formatRupiah(Number(row.original.nilai_buku) || 0)}
                    </span>
                ),
            },
            {
                accessorKey: "status",
                header: "Status",
                size: 100,
                cell: ({ row }) => {
                    const s = row.original.status;
                    if (s === "aktif") {
                        return (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                                Aktif
                            </span>
                        );
                    }
                    if (s === "habis_susut") {
                        return (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                                Habis Susut
                            </span>
                        );
                    }
                    if (s === "dijual") {
                        return (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                                Dijual
                            </span>
                        );
                    }
                    return (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-slate-100 text-slate-700 border">
                            {s}
                        </span>
                    );
                },
            },
        ],
        []
    );

    return (
        <>
            <DataTable
                columns={columns}
                data={assets}
                isLoading={isLoading}
                isFetching={isFetching}
                page={page}
                perPage={perPage}
                meta={meta}
                onPageChange={onPageChange}
                onPerPageChange={onPerPageChange}
                entityName="aset"
                onView={onDetail}
                onEdit={canManage ? onEdit : undefined}
                onDelete={canManage ? handleDelete : undefined}
                hideEdit={(a) => !canManage || a.status === "dijual" || a.status === "dihapus"}
                hideDelete={(a) => {
                    if (!canManage || a.status === "dijual" || a.status === "dihapus") {
                        return true;
                    }
                    if (typeof a.can_delete === "boolean") {
                        return !a.can_delete;
                    }
                    return (Number(a.total_penyusutan) || 0) > 0;
                }}
                extraActions={(a) => {
                    if (!canManage) return null;
                    const maxSusut =
                        (Number(a.nilai_buku) || 0) - (Number(a.nilai_residu) || 0);
                    const isLocked = a.status === "dijual" || a.status === "dihapus";
                    const canDepreciate = !isLocked && a.status === "aktif" && maxSusut > 0;
                    const canSell = !isLocked;

                    if (!canDepreciate && (!onSell || !canSell)) {
                        return null;
                    }

                    return (
                        <div className="flex items-center gap-1">
                            {canDepreciate && (
                                <DataTableActionButton
                                    variant="amber"
                                    className="table-action-susut"
                                    tooltip="Catat Penyusutan"
                                    onClick={() => onDepreciate(a)}
                                >
                                    <IconTrendingDown className="w-3.5 h-3.5" />
                                </DataTableActionButton>
                            )}

                            {onSell && canSell && (
                                <DataTableActionButton
                                    variant="emerald"
                                    className="table-action-jual"
                                    tooltip="Jual Aset"
                                    onClick={() => onSell(a)}
                                >
                                    <IconReceiptRefund className="w-3.5 h-3.5" />
                                </DataTableActionButton>
                            )}
                        </div>
                    );
                }}
            />

            <ConfirmDialog
                open={isConfirmOpen}
                onOpenChange={setIsConfirmOpen}
                title="Hapus Data Aset?"
                description={`Apakah Anda yakin ingin menghapus data aset '${assetToDelete?.nama}' (${assetToDelete?.nomor_aset})? Tindakan ini akan mengembalikan saldo kas jika dibayar secara tunai.`}
                confirmText={deleteAsset.isPending ? "Menghapus..." : "Hapus Aset"}
                isLoading={deleteAsset.isPending}
                variant="danger"
                onConfirm={handleConfirmDelete}
            />
        </>
    );
}
