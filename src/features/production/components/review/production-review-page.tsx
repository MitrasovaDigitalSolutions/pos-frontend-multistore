"use client";

import { useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { AccessDeniedState } from "@/components/ui/access-denied-state";
import { hasPermission, hasRole } from "@/constants/roles";
import { ROUTES } from "@/constants/routes";
import { useAppRouter } from "@/hooks/use-app-router";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { formatToReadableDate } from "@/lib/date-utils";
import { useSettingsStore } from "@/stores/settings-store";
import {
    IconAlertTriangle,
    IconArrowLeft,
    IconBan,
    IconCheck,
    IconCopy,
    IconEdit,
    IconFileInvoice,
    IconHistory,
    IconPackage,
    IconReceipt,
    IconRepeat,
    IconTag,
} from "@tabler/icons-react";
import type { Product } from "@/features/master/products/types";
import { useProductionDetail, useVoidProduction } from "../../api/production-api";
import { useSyncProductionStoreProducts } from "../../hooks/use-sync-store-products";
import {
    PRODUCTION_ALLOCATION_LABELS,
    PRODUCTION_POLICY_NOTES,
    PRODUCTION_REJECT_COA_CODE,
} from "../../constants/production-constants";
import { getErrorMessage } from "@/shared/errors/api-error";

interface ProductionReviewPageProps {
    productionUid: string;
}

export function ProductionReviewPage({ productionUid }: ProductionReviewPageProps) {
    const router = useAppRouter();
    const { data: session, status } = useSession();
    const userRoles = session?.user?.roles || [];
    const userPermissions = session?.user?.permissions || [];

    const hasViewPermission =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "view_production") ||
        hasPermission(userRoles, userPermissions, "manage_production");

    const hasManagePermission =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_production");

    const canManageBatchExpenses =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_expenses") ||
        hasPermission(userRoles, userPermissions, "manage_cash_accounts");

    const canViewPricing =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "view_products") ||
        hasPermission(userRoles, userPermissions, "manage_products") ||
        hasPermission(userRoles, userPermissions, "view_production") ||
        hasPermission(userRoles, userPermissions, "manage_production");

    const hppMethod = useSettingsStore((s) => s.getSetting("hpp_adjustment_method", "average"));

    const { data: res, isLoading } = useProductionDetail(productionUid, {
        enabled: hasViewPermission,
    });
    const production = res?.data;

    const liveStoreProducts = useSyncProductionStoreProducts(production);
    const liveProductsByUid = useMemo(() => {
        const map: Record<string, Product> = {};
        for (const p of liveStoreProducts) {
            map[p.uid] = p;
        }
        return map;
    }, [liveStoreProducts]);

    const voidMutation = useVoidProduction();
    const [isVoidConfirmOpen, setIsVoidConfirmOpen] = useState(false);

    if (status === "loading") {
        return (
            <div className="space-y-4 animate-pulse pb-28 sm:pb-8">
                <div className="h-24 rounded-2xl bg-white border border-slate-100 p-4" />
                <div className="h-64 rounded-2xl bg-white border border-slate-100 p-4" />
            </div>
        );
    }

    if (!hasViewPermission) {
        return (
            <AccessDeniedState
                description="Anda tidak memiliki izin untuk melihat ringkasan batch produksi."
                requiredPermission="view_production"
                showBackButton={true}
            />
        );
    }

    if (isLoading) {
        return (
            <div className="space-y-4 pb-24 sm:pb-8">
                <Skeleton className="h-20 w-full rounded-2xl" />
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                    <Skeleton className="xl:col-span-5 h-96 rounded-2xl" />
                    <Skeleton className="xl:col-span-7 h-96 rounded-2xl" />
                </div>
            </div>
        );
    }

    if (!production) {
        return (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3 max-w-md mx-auto mt-8">
                <p className="text-sm font-bold text-slate-900">Batch produksi tidak ditemukan</p>
                <Button
                    type="button"
                    onClick={() => router.push(ROUTES.ADMIN_PRODUCTION)}
                    className="h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                    Kembali ke Riwayat Produksi
                </Button>
            </div>
        );
    }

    const materials = production.materials || [];
    const outputs = production.outputs || [];
    const additionalCosts = production.additional_costs || production.additionalCosts || [];
    const cashAccount = production.cash_account || production.cashAccount;

    const totalGood = outputs.reduce((sum, o) => sum + (Number(o.kuantitas) || 0), 0);
    const totalReject =
        production.total_qty_reject ??
        outputs.reduce((sum, o) => sum + (Number(o.reject_kuantitas) || 0), 0);
    const totalKotor = totalGood + totalReject;

    const totalBiayaBahan = Number(production.total_biaya_bahan || 0);
    const totalPengeluaranKas =
        production.total_biaya_tambahan ??
        additionalCosts.reduce((sum, c) => sum + (Number(c.nominal) || 0), 0);
    const totalNilaiReject =
        production.total_nilai_reject ??
        outputs.reduce((sum, o) => sum + (Number(o.nilai_reject) || 0), 0);
    const totalAlokasiBagus = outputs.reduce((sum, o) => sum + (Number(o.subtotal_hpp) || 0), 0);

    const hppList = outputs.map((o) => Number(o.hpp_satuan || 0)).filter((v) => v > 0);
    const minHpp = hppList.length > 0 ? Math.min(...hppList) : 0;
    const maxHpp = hppList.length > 0 ? Math.max(...hppList) : 0;
    const hasDifferentHpp = hppList.length > 0 && minHpp !== maxHpp;
    const avgHpp = totalKotor > 0 ? Math.round(totalBiayaBahan / totalKotor) : 0;
    const hppHeadline = formatRupiah(hasDifferentHpp ? avgHpp : (hppList[0] ?? avgHpp));

    const allocationLabel =
        PRODUCTION_ALLOCATION_LABELS[production.metode_alokasi || "sales_value"] ||
        PRODUCTION_ALLOCATION_LABELS.sales_value;

    const canVoidThisBatch =
        production.status === "completed" &&
        hasManagePermission &&
        (totalPengeluaranKas <= 0 || canManageBatchExpenses);

    const handleConfirmVoid = async () => {
        try {
            await voidMutation.mutateAsync(production.uid);
            toast.success("Transaksi produksi & mutasi terkait berhasil dibatalkan (void).");
            setIsVoidConfirmOpen(false);
        } catch (err: unknown) {
            toast.error(getErrorMessage(err) || "Gagal membatalkan transaksi produksi.");
        }
    };

    return (
        <div className="space-y-4 pb-28 sm:pb-8">
            {/* Top Status Banner (Matches Screenshot 1) */}
            <div
                className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs ${
                    production.status === "void"
                        ? "bg-rose-50/70 border-rose-200"
                        : production.status === "draft"
                            ? "bg-amber-50/70 border-amber-200"
                            : "bg-emerald-50/70 border-emerald-200/80"
                }`}
            >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => router.push(ROUTES.ADMIN_PRODUCTION)}
                        className="h-9 w-9 p-0 rounded-xl bg-white/80 text-slate-700 hover:bg-white cursor-pointer shrink-0"
                        title="Kembali ke Riwayat"
                    >
                        <IconArrowLeft size={16} />
                    </Button>
                    <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                            production.status === "void"
                                ? "bg-rose-100 text-rose-700"
                                : production.status === "draft"
                                    ? "bg-amber-100 text-amber-700"
                                    : "bg-emerald-600 text-white"
                        }`}
                    >
                        {production.status === "void" ? <IconBan size={18} /> : <IconCheck size={18} />}
                    </div>
                    <div className="min-w-0">
                        <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                            {production.status === "draft"
                                ? `Draft Batch · ${production.nomor_produksi}`
                                : `Batch Tersimpan · ${production.nomor_produksi}`}
                        </h2>
                        <p className="text-[11px] text-slate-600">
                            {production.catatan ? `${production.catatan} · ` : ""}
                            Tanggal{" "}
                            {formatToReadableDate(production.tanggal_selesai || production.tanggal_mulai || production.tanggal)}
                            {" · "}
                            {totalGood} unit bagus + {totalReject} reject
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <StatusBadge status={production.status} />
                    {production.status === "draft" && hasManagePermission && (
                        <Button
                            type="button"
                            onClick={() => router.push(ROUTES.ADMIN_PRODUCTION_EDIT(production.uid))}
                            className="h-9 px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold gap-1.5 cursor-pointer"
                        >
                            <IconEdit size={14} />
                            <span>Edit Draft</span>
                        </Button>
                    )}
                </div>
            </div>

            {/* 2-Column Layout Matching Screenshot 1 */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
                {/* Left Column: Mutasi Stok, Sisa Bahan, Expense Kas, & Reject */}
                <div className="xl:col-span-5 bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
                    <div className="px-4 py-3 bg-emerald-50/60 border-b border-emerald-200/50 flex items-center gap-2">
                        <IconRepeat size={16} className="text-emerald-700" />
                        <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                            Yang Berubah — Mutasi Stok &amp; Sisa Bahan
                        </h3>
                    </div>

                    <div className="p-3.5 space-y-2.5">
                        {/* Material Cards */}
                        {materials.map((m) => {
                            const resolvedProduct = liveProductsByUid[m.product_uid] ?? m.product;
                            const unit = resolvedProduct?.unit?.simbol || resolvedProduct?.satuan || "unit";
                            const currentStock = Number(resolvedProduct?.stok ?? 0);
                            const unitCost =
                                Number(
                                    resolvedProduct?.harga_beli_avg ||
                                        resolvedProduct?.harga_beli ||
                                        m.harga_satuan,
                                ) || 0;
                            const remainingValue = Math.round(currentStock * unitCost);

                            return (
                                <div
                                    key={m.uid}
                                    className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-1.5"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <span className="text-xs font-bold text-slate-900 block truncate">
                                                {resolvedProduct?.nama || "Bahan Baku"}
                                            </span>
                                            {m.keterangan && (
                                                <span className="text-[11px] text-slate-500 italic block">
                                                    {m.keterangan}
                                                </span>
                                            )}
                                        </div>
                                        <span className="text-xs font-extrabold font-mono text-rose-700 shrink-0">
                                            -{m.kuantitas} {unit}
                                        </span>
                                    </div>
                                    <div className="px-2.5 py-1 rounded-lg bg-emerald-50/90 border border-emerald-200/70 text-[11px] font-semibold text-emerald-800 flex items-center justify-between gap-2">
                                        <span>
                                            Terpakai: <strong className="font-mono">{formatRupiah(m.subtotal)}</strong>
                                        </span>
                                        {resolvedProduct && (
                                            <span>
                                                Sisa stok: {currentStock} {unit} ({formatRupiah(remainingValue)})
                                            </span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}

                        {/* Goods Entered Stock Card */}
                        <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                                    <IconPackage size={15} className="text-emerald-600" />
                                    Barang Jadi Masuk Stok ({outputs.length} Produk / SKU)
                                </span>
                                <span className="text-xs font-extrabold font-mono text-emerald-700 shrink-0">
                                    +{totalGood} unit
                                </span>
                            </div>
                            <p className="text-[11px] text-slate-600 leading-relaxed">
                                {outputs
                                    .map((o) => `${o.product?.nama || "SKU"} (+${o.kuantitas})`)
                                    .join(" · ")}
                            </p>
                        </div>

                        {/* Batch Direct Cash Expenses Card (Separate from HPP) */}
                        {additionalCosts.length > 0 && (
                            <div className="p-3 rounded-xl border border-indigo-200/80 bg-indigo-50/50 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                                        <IconReceipt size={15} className="text-indigo-600" />
                                        Pengeluaran Langsung Batch (Potong Kas)
                                    </span>
                                    <span className="text-xs font-extrabold font-mono text-indigo-900">
                                        -{formatRupiah(totalPengeluaranKas)}
                                    </span>
                                </div>
                                {cashAccount && (
                                    <p className="text-[11px] text-indigo-800 font-medium">
                                        Sumber Kas: <strong>{cashAccount.nama}</strong> · Dicatat sebagai Expense terpisah (tidak masuk HPP)
                                    </p>
                                )}
                                <div className="space-y-1.5">
                                    {additionalCosts.map((c, idx) => {
                                        const cat = c.expense_category || c.expenseCategory;
                                        return (
                                            <div
                                                key={c.uid || idx}
                                                className="p-2 rounded-lg bg-white border border-indigo-100 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                                            >
                                                <div className="min-w-0">
                                                    <span className="font-bold text-slate-800 block">
                                                        {c.nama_biaya || cat?.nama || "Biaya Batch"}
                                                    </span>
                                                    <span className="text-[10px] text-slate-500">
                                                        {cat?.nama || "-"}
                                                        {cat?.coa?.kode ? ` (${cat.coa.kode})` : ""}
                                                        {c.tipe_hitung === "per_unit" && c.tarif !== null && c.tarif !== undefined
                                                            ? ` · ${formatRupiah(c.tarif)}/unit × ${totalKotor} unit`
                                                            : " · Total batch"}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    {c.expense?.nomor_pengeluaran && (
                                                        <Badge
                                                            variant="outline"
                                                            className={`text-[9px] font-mono px-1.5 py-0 ${
                                                                c.expense.status === "void"
                                                                    ? "bg-rose-50 text-rose-700 border-rose-200 line-through"
                                                                    : "bg-indigo-50 text-indigo-700 border-indigo-200"
                                                            }`}
                                                        >
                                                            {c.expense.nomor_pengeluaran}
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

                        {/* Reject Loss Card */}
                        {totalReject > 0 && (
                            <div className="p-3 rounded-xl border border-rose-200 bg-rose-50/70 space-y-1 text-[11px] text-rose-900">
                                <p className="font-bold text-rose-800">
                                    Beban Reject / Cacat Dicatat Terpisah ({totalReject} unit)
                                </p>
                                <p className="leading-relaxed">
                                    Rugi Reject ({PRODUCTION_REJECT_COA_CODE}):{" "}
                                    <strong className="font-mono">{formatRupiah(totalNilaiReject)}</strong>. Nilai
                                    persediaan {totalGood} produk bagus yang masuk ke stok adalah{" "}
                                    <strong className="font-mono">{formatRupiah(totalAlokasiBagus)}</strong> — HPP produk
                                    bagus tidak tercampur beban reject.
                                </p>
                            </div>
                        )}

                        {/* Void Action / Notice */}
                        <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/80 space-y-2 text-[11px] text-slate-600">
                            <p className="leading-relaxed">
                                {production.status === "void"
                                    ? `Batch ini telah dibatalkan (void)${
                                          production.voided_at ? ` pada ${formatToReadableDate(production.voided_at)}` : ""
                                      }. Mutasi stok, Expense kas tertaut, dan jurnal akuntansi sudah dibalik.`
                                    : "Salah input? Batalkan batch untuk membalik mutasi stok, Expense kas terkait, dan jurnal akuntansi secara otomatis, lalu catat ulang."}
                            </p>
                            {canVoidThisBatch && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setIsVoidConfirmOpen(true)}
                                    disabled={voidMutation.isPending}
                                    className="h-9 px-3 rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50 font-bold text-xs gap-1.5 cursor-pointer"
                                >
                                    <IconBan size={14} />
                                    <span>Batalkan (Void) Batch Ini</span>
                                </Button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right Column: Hasil Hitungan HPP Bahan Baku & Margin Kotor */}
                <div className="xl:col-span-7 bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
                    <div className="px-4 py-3 bg-amber-50/70 border-b border-amber-200/50 flex items-center gap-2">
                        <IconFileInvoice size={16} className="text-amber-700" />
                        <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                            Hasil Hitungan, HPP Bahan Baku &amp; Margin Kotor Pusat
                        </h3>
                    </div>

                    <div className="p-3.5 space-y-3">
                        {/* 4 KPI Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div className="p-3 rounded-xl bg-slate-50/90 border border-slate-200/80 space-y-0.5">
                                <span className="text-[10px] font-extrabold text-slate-500 uppercase block">
                                    DIBUAT
                                </span>
                                <span className="text-base font-extrabold text-slate-900 block">
                                    {totalKotor} unit{" "}
                                    <span className="text-xs font-semibold text-slate-500">
                                        ({totalGood} bagus + {totalReject} reject)
                                    </span>
                                </span>
                            </div>

                            <div className="p-3 rounded-xl bg-slate-50/90 border border-slate-200/80 space-y-0.5">
                                <span className="text-[10px] font-extrabold text-slate-500 uppercase block">
                                    TOTAL BAHAN BAKU (HPP POOL)
                                </span>
                                <span className="text-base font-extrabold font-mono text-slate-900 block">
                                    {formatRupiah(totalBiayaBahan)}
                                </span>
                                {totalPengeluaranKas > 0 && (
                                    <span className="text-[10px] text-indigo-700 font-semibold block">
                                        + Potong Kas Expense: {formatRupiah(totalPengeluaranKas)} (terpisah)
                                    </span>
                                )}
                            </div>

                            <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200/80 space-y-0.5">
                                <span className="text-[10px] font-extrabold text-emerald-700 uppercase block">
                                    HPP BAHAN BAKU
                                </span>
                                <span className="text-base sm:text-lg font-extrabold font-mono tabular-nums whitespace-nowrap text-emerald-900 block">
                                    {hppHeadline}{" "}
                                    <span className="text-xs font-bold">/unit</span>
                                </span>
                                {hasDifferentHpp && (
                                    <span className="text-[10px] text-emerald-800/90 font-mono tabular-nums block">
                                        Rentang: <span className="whitespace-nowrap">{formatRupiah(minHpp)}</span> s/d{" "}
                                        <span className="whitespace-nowrap">{formatRupiah(maxHpp)}</span>
                                    </span>
                                )}
                                <span className="text-[10px] text-emerald-700 block">
                                    100% murni Bahan Baku (tanpa pengeluaran kas/upah)
                                </span>
                            </div>

                            <div
                                className={`p-3 rounded-xl border space-y-0.5 ${
                                    totalReject > 0
                                        ? "bg-rose-50/80 border-rose-200"
                                        : "bg-slate-50/90 border-slate-200/80"
                                }`}
                            >
                                <span
                                    className={`text-[10px] font-extrabold uppercase block ${
                                        totalReject > 0 ? "text-rose-700" : "text-slate-500"
                                    }`}
                                >
                                    RUGI REJECT (BEBAN {PRODUCTION_REJECT_COA_CODE})
                                </span>
                                <span
                                    className={`text-lg sm:text-xl font-extrabold font-mono block ${
                                        totalReject > 0 ? "text-rose-700" : "text-slate-900"
                                    }`}
                                >
                                    {formatRupiah(totalNilaiReject)}
                                </span>
                                <span className="text-[10px] text-slate-500 block">
                                    {totalReject > 0
                                        ? `${totalReject} unit dipisah dari stok bagus`
                                        : "Tidak ada produk reject pada batch ini"}
                                </span>
                            </div>
                        </div>

                        {/* Table Summary per SKU */}
                        <div className="space-y-1.5">
                            <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
                                RINGKASAN PER PRODUK / SKU ({allocationLabel})
                            </span>
                            <div className="border border-slate-200/80 rounded-xl overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs border-collapse min-w-[500px]">
                                        <thead className="bg-slate-50 border-b border-slate-200/80 text-[10px] font-extrabold text-slate-500 uppercase">
                                            <tr>
                                                <th className="py-2 px-3">Produk Jadi (SKU)</th>
                                                <th className="py-2 px-2 text-center">Bagus / Rej</th>
                                                <th className="py-2 px-2 text-right">Jual</th>
                                                <th className="py-2 px-2 text-right">HPP / Unit</th>
                                                <th className="py-2 px-3 text-right">Margin Ktr</th>
                                                {production.status === "completed" && canViewPricing && (
                                                    <th className="py-2 px-2 text-right">Harga</th>
                                                )}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {outputs.map((o) => {
                                                const sellPrice = Number(
                                                    o.update_harga_jual && o.harga_jual_baru
                                                        ? o.harga_jual_baru
                                                        : o.harga_jual_lama ??
                                                              o.product?.harga_jual ??
                                                              o.product?.harga ??
                                                              0,
                                                );
                                                const hppUnit = Number(o.hpp_satuan || 0);
                                                const marginKotor = sellPrice - hppUnit;
                                                const rejectQty = Number(o.reject_kuantitas || 0);

                                                return (
                                                    <tr key={o.uid} className="hover:bg-slate-50/70">
                                                        <td className="py-2 px-3 font-semibold text-slate-900">
                                                            {o.product?.nama || "SKU Produk"}
                                                        </td>
                                                        <td className="py-2 px-2 text-center font-mono">
                                                            <span className="font-bold text-slate-800">
                                                                {o.kuantitas}
                                                            </span>{" "}
                                                            /{" "}
                                                            <span className={rejectQty > 0 ? "text-rose-600 font-bold" : "text-slate-400"}>
                                                                {rejectQty}
                                                            </span>
                                                        </td>
                                                        <td className="py-2 px-2 text-right font-mono text-slate-700">
                                                            {formatRupiah(sellPrice)}
                                                        </td>
                                                        <td className="py-2 px-2 text-right font-mono font-bold text-slate-900">
                                                            {formatRupiah(hppUnit)}
                                                        </td>
                                                        <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">
                                                            {formatRupiah(marginKotor)}
                                                        </td>
                                                        {production.status === "completed" && canViewPricing && (
                                                            <td className="py-2 px-2 text-right">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        router.push(
                                                                            ROUTES.ADMIN_PRICE_RECOMMENDATION_DETAIL(
                                                                                o.product_uid,
                                                                            ),
                                                                        )
                                                                    }
                                                                    className="h-8 px-2 rounded-lg text-[11px] font-bold text-emerald-700 hover:bg-emerald-50 border border-transparent hover:border-emerald-200 inline-flex items-center gap-1 cursor-pointer"
                                                                >
                                                                    <IconTag size={12} />
                                                                    <span>Cek Harga</span>
                                                                </button>
                                                            </td>
                                                        )}
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        {/* Notes */}
                        <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/70 text-[11px] text-amber-950 leading-relaxed">
                            <strong>Margin Kotor Bahan = Harga Jual − HPP Bahan Baku</strong> ({PRODUCTION_POLICY_NOTES.marginGross})
                        </div>

                        <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200/70 text-[11px] text-sky-950 space-y-0.5">
                            <p className="font-bold">
                                HPP Produk Tersimpan: {hppHeadline} /unit (harga beli rata-rata)
                            </p>
                            <p className="text-sky-800">
                                COGS penjualan Kasir POS mengikuti setting Pengaturan → Inventori &amp; HPP (
                                <code>hpp_adjustment_method = {hppMethod || "average"}</code>).
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Bottom Action Bar (Matches Screenshot 1) */}
            <div className="sticky bottom-3 z-20 bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl p-3 px-4 shadow-xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => router.push(ROUTES.ADMIN_STOCK_LEDGER)}
                        className="h-9.5 px-4 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-xs gap-1.5 cursor-pointer"
                    >
                        <IconHistory size={15} />
                        <span>Lihat Kartu Stok</span>
                    </Button>

                    {production.status === "completed" && canViewPricing && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => router.push(ROUTES.ADMIN_PRICE_RECOMMENDATIONS)}
                            className="h-9.5 px-4 rounded-xl border-slate-200 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 font-bold text-xs gap-1.5 cursor-pointer"
                        >
                            <IconTag size={15} />
                            <span>Rekomendasi Harga</span>
                        </Button>
                    )}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    {hasManagePermission && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                                router.push(`/admin/manufacturing/production/new?copyFrom=${production.uid}`)
                            }
                            className="h-9.5 px-4 rounded-xl border-emerald-300 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 font-bold text-xs gap-1.5 cursor-pointer"
                        >
                            <IconCopy size={15} />
                            <span>Salin untuk Batch Berikutnya</span>
                        </Button>
                    )}
                    <Button
                        type="button"
                        onClick={() => router.push(ROUTES.ADMIN_PRODUCTION)}
                        className="h-9.5 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer shadow-sm"
                    >
                        Selesai
                    </Button>
                </div>
            </div>

            <ConfirmDialog
                open={isVoidConfirmOpen}
                onOpenChange={setIsVoidConfirmOpen}
                title="Batalkan (Void) Batch Produksi"
                description={
                    <div className="space-y-2 text-left">
                        <p>
                            Apakah Anda yakin ingin membatalkan transaksi produksi{" "}
                            <span className="font-mono font-bold text-slate-900">
                                #{production.nomor_produksi}
                            </span>
                            ?
                        </p>
                        <div className="flex items-start gap-2 p-2.5 bg-rose-50 border border-rose-200/70 rounded-xl text-rose-800 text-[11px] leading-relaxed">
                            <IconAlertTriangle size={15} className="text-rose-600 shrink-0 mt-0.5" />
                            <span>
                                Sistem akan memulihkan stok bahan baku, menarik kembali stok barang bagus,{" "}
                                {totalPengeluaranKas > 0
                                    ? "membatalkan Expense & mengembalikan saldo Kas terkait, "
                                    : ""}
                                serta membalik jurnal akuntansi.
                            </span>
                        </div>
                    </div>
                }
                confirmText="Ya, Batalkan Transaksi"
                cancelText="Kembali"
                variant="danger"
                isLoading={voidMutation.isPending}
                onConfirm={handleConfirmVoid}
            />
        </div>
    );
}
