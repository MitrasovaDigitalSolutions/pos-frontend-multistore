"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { BaseDialog } from "@/components/ui/base-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { hasPermission, hasRole } from "@/constants/roles";
import { ROUTES } from "@/constants/routes";
import { useAppRouter } from "@/hooks/use-app-router";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { formatToReadableDate } from "@/lib/date-utils";
import {
    IconAlertTriangle,
    IconAssembly,
    IconBan,
    IconBox,
    IconCalendar,
    IconCheck,
    IconCoins,
    IconCopy,
    IconEdit,
    IconExternalLink,
    IconNotes,
    IconPackage,
    IconTrash,
    IconUser,
} from "@tabler/icons-react";
import {
    useDeleteProduction,
    useProductionDetail,
    useVoidProduction,
} from "../api/production-api";
import {
    PRODUCTION_ALLOCATION_LABELS,
    PRODUCTION_REJECT_COA_CODE,
} from "../constants/production-constants";
import type { ProductionMaterial, ProductionOutput } from "../types";
import { ProductionFinalizeDialog } from "./production-finalize-dialog";

interface ProductionDetailDialogProps {
    productionUid: string | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function ProductionDetailDialog({
    productionUid,
    open,
    onOpenChange,
}: ProductionDetailDialogProps) {
    const router = useAppRouter();
    const { data: session } = useSession();
    const userRoles = session?.user?.roles || [];
    const userPermissions = session?.user?.permissions || [];

    const hasManagePermission =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_production");

    const canManageBatchExpenses =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_expenses") ||
        hasPermission(userRoles, userPermissions, "manage_cash_accounts");

    const [isFinalizeOpen, setIsFinalizeOpen] = useState(false);
    const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
    const [isVoidConfirmOpen, setIsVoidConfirmOpen] = useState(false);

    const { data: res, isLoading } = useProductionDetail(productionUid);
    const production = res?.data;

    const deleteMutation = useDeleteProduction();
    const voidMutation = useVoidProduction();

    const totalOutputQty = (production?.outputs || []).reduce(
        (sum: number, o: ProductionOutput) => sum + Number(o.kuantitas || 0),
        0,
    );
    const totalRejectQty =
        production?.total_qty_reject ??
        (production?.outputs || []).reduce(
            (sum: number, o: ProductionOutput) => sum + Number(o.reject_kuantitas || 0),
            0,
        );
    const totalKotorQty = totalOutputQty + totalRejectQty;

    const totalMaterialQty = (production?.materials || []).reduce(
        (sum: number, m: ProductionMaterial) => sum + Number(m.kuantitas || 0),
        0,
    );

    const additionalCosts = production?.additional_costs || production?.additionalCosts || [];
    const cashAccount = production?.cash_account || production?.cashAccount;
    const totalBiayaTambahan =
        production?.total_biaya_tambahan ??
        additionalCosts.reduce((acc, c) => acc + (Number(c.nominal) || 0), 0);
    const totalBiayaBahan = Number(production?.total_biaya_bahan || 0);
    const totalNilaiReject =
        production?.total_nilai_reject ??
        (production?.outputs || []).reduce((s, o) => s + Number(o.nilai_reject || 0), 0);

    const handleDelete = async () => {
        if (!productionUid) return;
        try {
            await deleteMutation.mutateAsync(productionUid);
            toast.success("Draft produksi berhasil dihapus.");
            setIsDeleteConfirmOpen(false);
            onOpenChange(false);
        } catch (err: unknown) {
            const error = err as { message?: string };
            toast.error(error?.message || "Gagal menghapus draft produksi.");
        }
    };

    const handleVoid = async () => {
        if (!productionUid) return;
        try {
            await voidMutation.mutateAsync(productionUid);
            toast.success("Transaksi produksi berhasil dibatalkan (void).");
            setIsVoidConfirmOpen(false);
            onOpenChange(false);
        } catch (err: unknown) {
            const error = err as { message?: string };
            toast.error(error?.message || "Gagal membatalkan transaksi produksi.");
        }
    };

    const handleEdit = () => {
        if (!production) return;
        onOpenChange(false);
        router.push(ROUTES.ADMIN_PRODUCTION_EDIT(production.uid));
    };

    const handleOpenReview = () => {
        if (!production) return;
        onOpenChange(false);
        router.push(`/admin/manufacturing/production/${production.uid}`);
    };

    const handleCopyBatch = () => {
        if (!production) return;
        onOpenChange(false);
        router.push(`/admin/manufacturing/production/new?copyFrom=${production.uid}`);
    };

    return (
        <>
            <BaseDialog
                open={open}
                onOpenChange={onOpenChange}
                title={
                    <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-200/60 shrink-0">
                            <IconAssembly size={16} />
                        </div>
                        <span className="text-sm sm:text-base font-extrabold text-slate-800">
                            Detail Batch Produksi
                        </span>
                    </div>
                }
                headerRight={
                    production && (
                        <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={handleOpenReview}
                            className="h-7 px-2.5 text-[11px] font-bold rounded-lg border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100 gap-1 cursor-pointer mr-1"
                        >
                            <IconExternalLink size={12} />
                            <span>Ringkasan</span>
                        </Button>
                    )
                }
                className="sm:max-w-4xl"
                scrollable={true}
            >
                {isLoading ? (
                    <div className="space-y-3 py-1">
                        <Skeleton className="h-16 w-full rounded-xl" />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <Skeleton className="h-44 w-full rounded-xl" />
                            <Skeleton className="h-44 w-full rounded-xl" />
                        </div>
                    </div>
                ) : !production ? (
                    <div className="p-8 text-center text-xs text-slate-400">
                        Data transaksi produksi tidak ditemukan.
                    </div>
                ) : (
                    <div className="space-y-3 pb-1">
                        {/* Metadata Strip */}
                        <div className="bg-slate-50/90 border border-slate-200/70 rounded-xl p-2.5 sm:p-3 space-y-2">
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
                                <div>
                                    <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider block leading-none mb-1">
                                        No. Produksi
                                    </span>
                                    <span className="font-mono font-bold text-slate-900 text-xs">
                                        {production.nomor_produksi}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider block leading-none mb-1">
                                        Tanggal Mulai
                                    </span>
                                    <span className="font-semibold text-slate-700 text-xs flex items-center gap-1">
                                        <IconCalendar size={12} className="text-slate-400 shrink-0" />
                                        <span>
                                            {formatToReadableDate(
                                                production.tanggal_mulai || production.tanggal,
                                            )}
                                        </span>
                                    </span>
                                </div>
                                <div>
                                    <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider block leading-none mb-1">
                                        Tanggal Selesai
                                    </span>
                                    <span className="font-semibold text-slate-700 text-xs">
                                        {production.tanggal_selesai
                                            ? formatToReadableDate(production.tanggal_selesai)
                                            : production.status === "draft"
                                                ? "Draft"
                                                : "-"}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider block leading-none mb-1">
                                        Metode HPP
                                    </span>
                                    <span className="font-semibold text-slate-700 text-[11px]">
                                        {PRODUCTION_ALLOCATION_LABELS[
                                            production.metode_alokasi || "sales_value"
                                        ] || "Rasio Harga Jual (6.2)"}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider block leading-none mb-1">
                                        Operator
                                    </span>
                                    <div className="flex items-center gap-1 font-semibold text-slate-700 text-xs truncate">
                                        <IconUser size={13} className="text-slate-400 shrink-0" />
                                        <span className="truncate">{production.user?.name || "System"}</span>
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider block leading-none mb-1">
                                        Status
                                    </span>
                                    <StatusBadge status={production.status} />
                                </div>
                            </div>

                            {production.status === "void" && production.voided_at && (
                                <div className="pt-2 border-t border-rose-200/60 flex items-center gap-1.5 text-[11px] text-rose-700 font-medium">
                                    <IconBan size={14} className="text-rose-500 shrink-0" />
                                    <span>
                                        Dibatalkan (Void) pada{" "}
                                        {formatToReadableDate(production.voided_at)}. Stok &amp; Expense kas tertaut sudah dibalik.
                                    </span>
                                </div>
                            )}

                            {production.catatan && (
                                <div className="pt-2 border-t border-slate-200/60 flex items-start gap-1.5 text-[11px] text-slate-600">
                                    <IconNotes size={13} className="text-slate-400 shrink-0 mt-0.5" />
                                    <span className="italic leading-snug">{production.catatan}</span>
                                </div>
                            )}
                        </div>

                        {/* 2-Column Tables */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
                            {/* Bahan Terpakai */}
                            <div className="border border-slate-200/80 rounded-xl overflow-hidden shadow-2xs bg-white">
                                <div className="bg-amber-50/70 border-b border-amber-100/80 px-3 py-2 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <IconBox size={15} className="text-amber-600 shrink-0" />
                                        <h4 className="text-xs font-bold text-amber-950 uppercase tracking-wide truncate">
                                            Bahan Terpakai ({production.materials?.length || 0})
                                        </h4>
                                    </div>
                                    <span className="text-[11px] font-extrabold text-amber-900 bg-amber-100/80 border border-amber-200 px-2 py-0.5 rounded-md font-mono shrink-0">
                                        {formatRupiah(totalBiayaBahan)}
                                    </span>
                                </div>

                                <div className="overflow-x-auto max-h-60 overflow-y-auto">
                                    <table className="w-full text-left text-[11px] border-collapse">
                                        <thead className="sticky top-0 z-10 bg-slate-100/90 border-b border-slate-200/80 text-[9px] font-extrabold text-slate-500 uppercase">
                                            <tr>
                                                <th className="py-1.5 px-2.5">Bahan</th>
                                                <th className="py-1.5 px-2 text-right">Qty</th>
                                                <th className="py-1.5 px-2 text-right">Harga</th>
                                                <th className="py-1.5 px-2.5 text-right">Subtotal</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {(production.materials || []).map((m: ProductionMaterial) => (
                                                <tr key={m.uid} className="hover:bg-slate-50/60">
                                                    <td className="py-1.5 px-2.5">
                                                        <span className="font-semibold text-slate-800 block truncate max-w-[140px]">
                                                            {m.product?.nama || "Item Bahan"}
                                                        </span>
                                                        {m.keterangan && (
                                                            <span className="text-[9px] text-slate-500 italic block truncate max-w-[150px]">
                                                                {m.keterangan}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="py-1.5 px-2 text-right font-medium text-slate-700 whitespace-nowrap">
                                                        {m.kuantitas}
                                                    </td>
                                                    <td className="py-1.5 px-2 text-right text-slate-500 font-mono whitespace-nowrap">
                                                        {formatRupiah(m.harga_satuan)}
                                                    </td>
                                                    <td className="py-1.5 px-2.5 text-right font-bold text-slate-800 font-mono whitespace-nowrap">
                                                        {formatRupiah(m.subtotal)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                        <tfoot className="border-t border-slate-200 bg-slate-50/80 font-bold text-[10px] text-slate-700">
                                            <tr>
                                                <td className="py-1.5 px-2.5">Total</td>
                                                <td className="py-1.5 px-2 text-right">{totalMaterialQty}</td>
                                                <td className="py-1.5 px-2"></td>
                                                <td className="py-1.5 px-2.5 text-right font-mono text-amber-900 font-extrabold">
                                                    {formatRupiah(totalBiayaBahan)}
                                                </td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            </div>

                            {/* Barang Jadi + Reject */}
                            <div className="border border-slate-200/80 rounded-xl overflow-hidden shadow-2xs bg-white">
                                <div className="bg-emerald-50/70 border-b border-emerald-100/80 px-3 py-2 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <IconPackage size={15} className="text-emerald-600 shrink-0" />
                                        <h4 className="text-xs font-bold text-emerald-950 uppercase tracking-wide truncate">
                                            Barang Jadi ({production.outputs?.length || 0})
                                        </h4>
                                    </div>
                                    <span className="text-[11px] font-extrabold text-emerald-900 bg-emerald-100/80 border border-emerald-200 px-2 py-0.5 rounded-md font-mono shrink-0">
                                        {totalOutputQty} Bagus
                                        {totalRejectQty > 0 ? ` · ${totalRejectQty} Rej` : ""}
                                    </span>
                                </div>

                                <div className="overflow-x-auto max-h-60 overflow-y-auto">
                                    <table className="w-full text-left text-[11px] border-collapse">
                                        <thead className="sticky top-0 z-10 bg-slate-100/90 border-b border-slate-200/80 text-[9px] font-extrabold text-slate-500 uppercase">
                                            <tr>
                                                <th className="py-1.5 px-2.5">SKU</th>
                                                <th className="py-1.5 px-2 text-center">Bagus/Rej</th>
                                                <th className="py-1.5 px-2 text-right">HPP</th>
                                                <th className="py-1.5 px-2.5 text-right">Nilai Bagus</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {(production.outputs || []).map((o: ProductionOutput) => {
                                                const rej = Number(o.reject_kuantitas || 0);
                                                return (
                                                    <tr key={o.uid} className="hover:bg-slate-50/60">
                                                        <td className="py-1.5 px-2.5">
                                                            <span className="font-semibold text-slate-800 block truncate max-w-[130px]">
                                                                {o.product?.nama || "SKU"}
                                                            </span>
                                                        </td>
                                                        <td className="py-1.5 px-2 text-center font-mono whitespace-nowrap">
                                                            <strong className="text-emerald-700">{o.kuantitas}</strong>
                                                            {" / "}
                                                            <span className={rej > 0 ? "text-rose-600 font-bold" : "text-slate-400"}>
                                                                {rej}
                                                            </span>
                                                        </td>
                                                        <td className="py-1.5 px-2 text-right text-slate-600 font-mono whitespace-nowrap">
                                                            {formatRupiah(o.hpp_satuan)}
                                                        </td>
                                                        <td className="py-1.5 px-2.5 text-right font-bold text-slate-800 font-mono whitespace-nowrap">
                                                            {formatRupiah(o.subtotal_hpp)}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                        <tfoot className="border-t border-slate-200 bg-slate-50/80 font-bold text-[10px] text-slate-700">
                                            <tr>
                                                <td className="py-1.5 px-2.5">Total Bagus</td>
                                                <td className="py-1.5 px-2 text-center text-emerald-800">
                                                    {totalOutputQty} / {totalRejectQty}
                                                </td>
                                                <td className="py-1.5 px-2"></td>
                                                <td className="py-1.5 px-2.5 text-right font-mono text-emerald-900 font-extrabold">
                                                    {formatRupiah(
                                                        (production.outputs || []).reduce(
                                                            (s, o) => s + Number(o.subtotal_hpp || 0),
                                                            0,
                                                        ),
                                                    )}
                                                </td>
                                            </tr>
                                            {totalRejectQty > 0 && (
                                                <tr className="bg-rose-50/60 text-rose-800 border-t border-rose-100">
                                                    <td colSpan={3} className="py-1.5 px-2.5">
                                                        Rugi Reject ({PRODUCTION_REJECT_COA_CODE})
                                                    </td>
                                                    <td className="py-1.5 px-2.5 text-right font-mono font-extrabold">
                                                        {formatRupiah(totalNilaiReject)}
                                                    </td>
                                                </tr>
                                            )}
                                        </tfoot>
                                    </table>
                                </div>
                            </div>
                        </div>

                        {/* Pengeluaran Langsung Batch (Tidak Masuk HPP) */}
                        {additionalCosts.length > 0 && (
                            <div className="border border-indigo-200/80 rounded-xl overflow-hidden shadow-2xs bg-white">
                                <div className="bg-indigo-50/70 border-b border-indigo-100/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <IconCoins size={15} className="text-indigo-600 shrink-0" />
                                        <h4 className="text-xs font-bold text-indigo-950 uppercase tracking-wide truncate">
                                            Pengeluaran Langsung Batch (Potong Kas · Tidak Masuk HPP)
                                        </h4>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        {cashAccount && (
                                            <Badge variant="outline" className="bg-white text-[10px] font-semibold">
                                                Kas: {cashAccount.nama}
                                            </Badge>
                                        )}
                                        <span className="text-[11px] font-extrabold text-indigo-900 bg-indigo-100/80 border border-indigo-200 px-2 py-0.5 rounded-md font-mono">
                                            {formatRupiah(totalBiayaTambahan)}
                                        </span>
                                    </div>
                                </div>
                                <div className="divide-y divide-slate-100 text-xs">
                                    {additionalCosts.map((c, idx) => {
                                        const cat = c.expense_category || c.expenseCategory;
                                        return (
                                            <div
                                                key={c.uid || idx}
                                                className="flex flex-wrap items-center justify-between gap-2 py-2 px-3 hover:bg-slate-50/60"
                                            >
                                                <div className="min-w-0">
                                                    <span className="font-semibold text-slate-800 block">
                                                        {c.nama_biaya || cat?.nama || "Biaya Batch"}
                                                    </span>
                                                    <span className="text-[10px] text-slate-500">
                                                        Kategori: {cat?.nama || "-"}
                                                        {cat?.coa?.kode ? ` (${cat.coa.kode})` : ""}
                                                        {c.tipe_hitung === "per_unit" && c.tarif !== null && c.tarif !== undefined
                                                            ? ` · Per Barang Jadi ${formatRupiah(c.tarif)} × ${totalKotorQty} unit`
                                                            : " · Total batch"}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    {c.expense?.nomor_pengeluaran && (
                                                        <Badge
                                                            variant="outline"
                                                            className={`font-mono text-[10px] ${
                                                                c.expense.status === "void"
                                                                    ? "bg-rose-50 text-rose-700 border-rose-200 line-through"
                                                                    : "bg-indigo-50 text-indigo-700 border-indigo-200"
                                                            }`}
                                                        >
                                                            {c.expense.nomor_pengeluaran} ({c.expense.status || "active"})
                                                        </Badge>
                                                    )}
                                                    <span className="font-mono font-bold text-slate-900">
                                                        {formatRupiah(c.nominal)}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Summary Banner */}
                        <div className="p-2.5 px-3 bg-slate-100/80 border border-slate-200/80 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex flex-wrap items-center gap-3 text-slate-600">
                                <span>
                                    Total HPP Bahan Baku:{" "}
                                    <strong className="text-slate-900 font-mono">
                                        {formatRupiah(totalBiayaBahan)}
                                    </strong>
                                </span>
                                {totalBiayaTambahan > 0 && (
                                    <span>
                                        Potong Kas (Expense):{" "}
                                        <strong className="text-indigo-800 font-mono">
                                            {formatRupiah(totalBiayaTambahan)}
                                        </strong>
                                    </span>
                                )}
                            </div>
                            {totalRejectQty > 0 && (
                                <span className="font-bold text-rose-700 font-mono">
                                    Rugi Reject ({PRODUCTION_REJECT_COA_CODE}): {formatRupiah(totalNilaiReject)}
                                </span>
                            )}
                        </div>

                        {/* Footer Action Buttons */}
                        {hasManagePermission && (
                            <div className="pt-3 mt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    {production.status === "draft" && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setIsDeleteConfirmOpen(true)}
                                            className="h-9 px-3 text-xs font-bold text-rose-600 border-rose-200 hover:bg-rose-50 rounded-xl cursor-pointer"
                                        >
                                            <IconTrash size={14} />
                                            <span>Hapus Draft</span>
                                        </Button>
                                    )}

                                    {production.status === "completed" &&
                                        (totalBiayaTambahan <= 0 || canManageBatchExpenses) && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setIsVoidConfirmOpen(true)}
                                                className="h-9 px-3 text-xs font-bold text-rose-600 border-rose-200 hover:bg-rose-50 rounded-xl cursor-pointer"
                                            >
                                                <IconBan size={14} />
                                                <span>Batalkan (Void)</span>
                                            </Button>
                                        )}
                                </div>

                                <div className="flex items-center gap-2">
                                    {production.status === "completed" && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={handleCopyBatch}
                                            className="h-9 px-3 text-xs font-bold text-emerald-700 border-emerald-200 hover:bg-emerald-50 rounded-xl cursor-pointer gap-1"
                                        >
                                            <IconCopy size={14} />
                                            <span>Salin Batch</span>
                                        </Button>
                                    )}

                                    {production.status === "draft" && (
                                        <>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={handleEdit}
                                                className="h-9 px-3 text-xs font-bold text-slate-700 border-slate-200 hover:bg-slate-50 rounded-xl cursor-pointer"
                                            >
                                                <IconEdit size={14} />
                                                <span>Edit Draft</span>
                                            </Button>

                                            <Button
                                                type="button"
                                                size="sm"
                                                onClick={() => setIsFinalizeOpen(true)}
                                                className="h-9 px-3.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl cursor-pointer shadow-sm shadow-emerald-600/20"
                                            >
                                                <IconCheck size={14} />
                                                <span>Finalisasi Produksi</span>
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </BaseDialog>

            {/* Confirm Delete */}
            <ConfirmDialog
                open={isDeleteConfirmOpen}
                onOpenChange={setIsDeleteConfirmOpen}
                title="Hapus Draft Produksi"
                description={
                    <span>
                        Apakah Anda yakin ingin menghapus draft produksi{" "}
                        <span className="font-mono font-bold text-slate-800">
                            #{production?.nomor_produksi}
                        </span>
                        ? Tindakan ini akan menghapus data draft secara permanen.
                    </span>
                }
                confirmText="Hapus Draft"
                cancelText="Batal"
                variant="danger"
                isLoading={deleteMutation.isPending}
                onConfirm={handleDelete}
            />

            {/* Confirm Void */}
            <ConfirmDialog
                open={isVoidConfirmOpen}
                onOpenChange={setIsVoidConfirmOpen}
                title="Batalkan (Void) Produksi"
                description={
                    <div className="space-y-2 text-left">
                        <p>
                            Apakah Anda yakin ingin membatalkan transaksi produksi{" "}
                            <span className="font-mono font-bold text-slate-800">
                                #{production?.nomor_produksi}
                            </span>
                            ?
                        </p>
                        <div className="flex items-start gap-1.5 p-2 bg-rose-50 border border-rose-200/60 rounded-lg text-rose-800 text-[11px] leading-relaxed">
                            <IconAlertTriangle size={15} className="text-rose-600 shrink-0 mt-0.5" />
                            <span>
                                Pembatalan ini akan memulihkan stok bahan baku, menarik kembali stok
                                barang bagus, {totalBiayaTambahan > 0 ? "me-void Expense & mengembalikan saldo Kas, " : ""}
                                dan membalik jurnal akuntansi. Tindakan ini tidak dapat diulang.
                            </span>
                        </div>
                    </div>
                }
                confirmText="Ya, Batalkan Transaksi"
                cancelText="Kembali"
                variant="danger"
                isLoading={voidMutation.isPending}
                onConfirm={handleVoid}
            />

            {/* Finalize Dialog */}
            <ProductionFinalizeDialog
                open={isFinalizeOpen}
                onOpenChange={setIsFinalizeOpen}
                productionUid={productionUid}
                nomorProduksi={production?.nomor_produksi}
                production={production}
                onSuccess={() => {
                    onOpenChange(false);
                }}
            />
        </>
    );
}
