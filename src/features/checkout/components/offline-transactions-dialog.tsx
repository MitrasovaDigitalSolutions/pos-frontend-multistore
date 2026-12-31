"use client";

import { useCallback, useEffect, useState } from "react";
import { db } from "@/lib/db";
import type { OfflineTransactionRecord, OfflineDebtPaymentRecord } from "@/lib/db";
import { useNetworkStatus } from "@/hooks/use-network-status";
import type { OfflineReadinessState } from "@/hooks/use-offline-readiness";
import type { SyncProgress } from "@/features/checkout/services/catalog-sync-manager";
import { useSyncEngine } from "@/features/checkout/hooks/use-sync-engine";
import { toast } from "sonner";
import {
    IconCloudUpload,
    IconRefresh,
    IconWifi,
    IconWifiOff,
    IconDownload,
    IconUpload,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { BaseDialog } from "@/components/ui/base-dialog";
import { cn } from "@/lib/utils";
import { exportOfflineBackup, importOfflineBackup } from "@/features/checkout/utils/offline-backup";
import { OfflineTransactionsTable } from "./offline-transactions-table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { useSession } from "next-auth/react";
import { formatToReadableDateTime } from "@/lib/date-utils";
import { useCheckoutStore } from "@/stores/checkout-store";
import { useTutorialStore } from "@/stores/tutorial-store";

// ─── Unified Record Type ──────────────────────────────────────────────────────

export type OfflineRecord =
    | (OfflineTransactionRecord & { recordType: "transaction" })
    | (OfflineDebtPaymentRecord & { recordType: "debt_payment" });

// ─── Component ────────────────────────────────────────────────────────────────

interface OfflineTransactionsDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    offlineReadiness?: OfflineReadinessState;
    onCatalogSyncRequest?: () => void;
    isCatalogSyncing?: boolean;
    catalogProgress?: SyncProgress;
}

export function OfflineTransactionsDialog({
    open,
    onOpenChange,
    offlineReadiness,
    onCatalogSyncRequest,
    isCatalogSyncing = false,
    catalogProgress,
}: OfflineTransactionsDialogProps) {
    const isOnline = useNetworkStatus();
    const {
        triggerSelectedSync,
        triggerSingleDebtPaymentSync,
        isSyncing,
        updatePendingCount,
    } = useSyncEngine();
    const { data: session } = useSession();

    const [records, setRecords] = useState<OfflineRecord[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isDeleting, setIsDeleting] = useState(false);
    const [selectedUids, setSelectedUids] = useState<Set<string>>(new Set());
    const [deleteTarget, setDeleteTarget] = useState<OfflineRecord | null>(null);

    const loadRecords = useCallback(async () => {
        setIsLoading(true);
        try {
            const [txs, debts] = await Promise.all([
                db.offlineTransactions.orderBy("timestamp").reverse().toArray(),
                db.offlineDebtPayments.orderBy("timestamp").reverse().toArray(),
            ]);

            const isTutorialRunning = useTutorialStore.getState().isRunning;
            let cleanTxs = txs;
            if (!isTutorialRunning) {
                cleanTxs = txs.filter((t) => {
                    const isMock =
                        t.uid === "offline-tutorial-mock" ||
                        t.uid.startsWith("offline-tutorial-") ||
                        t.uid.startsWith("mock-");
                    if (isMock) {
                        db.offlineTransactions.delete(t.uid).catch(() => {});
                        return false;
                    }
                    return true;
                });
            }

            const combined: OfflineRecord[] = [
                ...cleanTxs.map((t) => ({ ...t, recordType: "transaction" as const })),
                ...debts.map((d) => ({ ...d, recordType: "debt_payment" as const })),
            ];

            // Sort newest first
            combined.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

            setRecords(combined);
        } catch (err) {
            console.error("Gagal memuat riwayat transaksi offline:", err);
            toast.error("Gagal memuat riwayat transaksi offline.");
        } finally {
            setIsLoading(false);
        }
    }, []);

    // Load records when dialog is opened
    useEffect(() => {
        if (open) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            loadRecords();
            setSelectedUids(new Set());
        }
    }, [open, loadRecords]);

    // Unsynced/Failed records are checkable
    const syncableRecords = records.filter((r) => r.status === "pending" || r.status === "failed");
    const isAllSelected = syncableRecords.length > 0 && selectedUids.size === syncableRecords.length;

    const handleSelectAllToggle = () => {
        if (isAllSelected) {
            setSelectedUids(new Set());
        } else {
            const next = new Set<string>();
            syncableRecords.forEach((r) => next.add(r.uid));
            setSelectedUids(next);
        }
    };

    const handleRowSelectToggle = (uid: string) => {
        setSelectedUids((prev) => {
            const next = new Set(prev);
            if (next.has(uid)) {
                next.delete(uid);
            } else {
                next.add(uid);
            }
            return next;
        });
    };

    const handleSyncSelected = async () => {
        if (!isOnline) {
            toast.error("Tidak dapat mengirim: koneksi offline.");
            return;
        }

        const toSync = Array.from(selectedUids);
        if (toSync.length === 0) return;

        try {
            // Separate transaction UIDs and debt payment UIDs
            const txUids: string[] = [];
            const debtUids: string[] = [];

            for (const uid of toSync) {
                const record = records.find((r) => r.uid === uid);
                if (record?.recordType === "debt_payment") {
                    debtUids.push(uid);
                } else {
                    txUids.push(uid);
                }
            }

            // Sync transactions
            if (txUids.length > 0) {
                await triggerSelectedSync(txUids);
            }

            // Sync debt payments
            for (const uid of debtUids) {
                await triggerSingleDebtPaymentSync(uid);
            }

            await loadRecords();
            await updatePendingCount();
            if (typeof window !== "undefined") {
                window.dispatchEvent(new Event("pos_pending_count_updated"));
            }
            setSelectedUids(new Set());
        } catch (err) {
            console.error("Gagal sinkronisasi terpilih:", err);
        }
    };

    const handleExportBackup = async () => {
        await exportOfflineBackup();
    };

    const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        await importOfflineBackup(file, async () => {
            await loadRecords();
            await updatePendingCount();
        });

        // Reset input value so it can trigger onChange again for the same file if needed
        e.target.value = "";
    };

    const handleDeleteConfirm = async () => {
        if (!deleteTarget || isDeleting) return;
        const target = deleteTarget;
        const uid = target.uid;

        try {
            setIsDeleting(true);
            if (target.recordType === "debt_payment") {
                // ── Delete offline debt payment ──
                if (target.status !== "synced") {
                    // Revert local member debt
                    const memberUid = target.member_uid || (target.payload as { member_uid?: string })?.member_uid;
                    const payAmount = Number(target.amount) || Number((target.payload as { amount?: number })?.amount) || 0;

                    if (memberUid && payAmount > 0) {
                        try {
                            const member = await db.members.get(memberUid);
                            let restoredDebt = payAmount;
                            if (member) {
                                restoredDebt = (member.hutang || 0) + payAmount;
                                await db.members.update(memberUid, { hutang: restoredDebt });
                            } else {
                                await db.members.put({
                                    uid: memberUid,
                                    kode: memberUid.slice(0, 8),
                                    nama: target.member_nama,
                                    email: null,
                                    nomor_telepon: null,
                                    alamat: null,
                                    tanggal_lahir: null,
                                    jenis_kelamin: null,
                                    poin: 0,
                                    status: "active",
                                    hutang: restoredDebt,
                                });
                            }

                            const currentSelected = useCheckoutStore.getState().selectedMember;
                            if (currentSelected?.uid === memberUid) {
                                const restoredMember = { ...currentSelected, hutang: (currentSelected.hutang || 0) + payAmount };
                                useCheckoutStore.getState().setSelectedMember(restoredMember);
                            }
                        } catch (debtErr) {
                            console.warn(`Gagal mengembalikan hutang member ${memberUid}:`, debtErr);
                        }
                    }
                }

                // Delete from offlineDebtPayments
                await db.offlineDebtPayments.delete(uid);
            } else {
                // ── Delete offline transaction (existing logic) ──
                if (target.status !== "synced") {
                    const payload = target.payload;

                    // 1. Revert local stock
                    if (payload && Array.isArray(payload.items)) {
                        const items = payload.items as Array<{ product_uid?: string; product_id?: string; quantity?: number }>;
                        for (const item of items) {
                            const productUid = item.product_uid || item.product_id;
                            const qty = Number(item.quantity) || 0;
                            if (productUid && qty > 0) {
                                try {
                                    const product = await db.products.get(productUid);
                                    if (product) {
                                        const newStock = product.stok + qty;
                                        await db.products.update(productUid, { stok: newStock });
                                    }
                                } catch (stockErr) {
                                    console.warn(`Gagal mengembalikan stok produk ${productUid}:`, stockErr);
                                }
                            }
                        }
                    }

                    // 2. Revert local member debt
                    const memberUid = payload?.member_uid as string | undefined;
                    const debtDetails = payload?.debt_details as { debt_amount?: number } | undefined;
                    if (memberUid && debtDetails && typeof debtDetails === "object") {
                        const debtAmount = Number(debtDetails.debt_amount) || 0;
                        if (debtAmount > 0) {
                            try {
                                const member = await db.members.get(memberUid as string);
                                if (member) {
                                    const newDebt = Math.max(0, (member.hutang || 0) - debtAmount);
                                    await db.members.update(memberUid as string, { hutang: newDebt });
                                }
                            } catch (debtErr) {
                                console.warn(`Gagal mengembalikan hutang member ${memberUid}:`, debtErr);
                            }
                        }
                    }

                    // 3. Revert local cash drawer expected_cash / cash_sales_total
                    const payMode = String(payload?.payment_method || payload?.metode_pembayaran || "cash");
                    const cashReceived = Number(payload?.cash_received || payload?.cash_amount) || 0;
                    const grandTotal = target.receiptData?.total ?? 0;
                    const cashAdded = payMode === "cash" ? grandTotal : (payMode === "debt" ? cashReceived : 0);

                    if (cashAdded > 0) {
                        const activeSessionId = session?.cashDrawerSessionId;
                        if (activeSessionId) {
                            try {
                                const dbSession = await db.cashDrawerSessions.get(activeSessionId);
                                if (dbSession) {
                                    const newExpectedCash = Math.max(0, (dbSession.expected_cash || 0) - cashAdded);
                                    const newCashSalesTotal = Math.max(0, (dbSession.cash_sales_total || 0) - cashAdded);

                                    await db.cashDrawerSessions.update(activeSessionId, {
                                        expected_cash: newExpectedCash,
                                        cash_sales_total: newCashSalesTotal,
                                    });

                                    // Find and delete matching offline cash drawer movement if any
                                    const offlineReceiptUid = `OFFLINE-${uid}`;
                                    const movements = await db.cashDrawerMovements
                                        .where("reference_uid")
                                        .equals(offlineReceiptUid)
                                        .toArray();
                                    for (const m of movements) {
                                        await db.cashDrawerMovements.delete(m.uid);
                                    }
                                }
                            } catch (drawerErr) {
                                console.warn("Gagal mengembalikan laci kasir lokal:", drawerErr);
                            }
                        }
                    }

                    // Delete from offlineQueue
                    await db.offlineQueue.where("uid").equals(uid).delete();
                }

                // Delete from offlineTransactions
                await db.offlineTransactions.delete(uid);
            }

            toast.success(
                target.recordType === "debt_payment"
                    ? "Pembayaran hutang offline berhasil dihapus."
                    : "Transaksi offline berhasil dihapus."
            );
        } catch (err) {
            console.error("Gagal menghapus record offline:", err);
            toast.error("Gagal menghapus record offline.");
        } finally {
            setDeleteTarget(null);
            setIsDeleting(false);
            if (typeof window !== "undefined") {
                window.dispatchEvent(new Event("pos_member_updated"));
                window.dispatchEvent(new Event("pos_pending_count_updated"));
            }

            // Reload records & counts
            await loadRecords();
            await updatePendingCount();

            // Remove from selected list if checked
            setSelectedUids((prev) => {
                const next = new Set(prev);
                next.delete(uid);
                return next;
            });
        }
    };

    const pendingCount = records.filter((r) => r.status === "pending").length;
    const syncedCount = records.filter((r) => r.status === "synced").length;
    const failedCount = records.filter((r) => r.status === "failed").length;

    return (
        <BaseDialog
            open={open}
            onOpenChange={onOpenChange}
            title={
                <div className="flex items-center gap-2">
                    <IconCloudUpload size={20} className="text-emerald-500" />
                    <span>Daftar Transaksi Offline</span>
                </div>
            }
            className="w-[calc(100vw-1.5rem)] sm:w-full sm:max-w-4xl flex flex-col max-h-[90dvh]"
        >
            <div className="space-y-3 pt-3 min-w-0">
                {/* Unified Network & Offline Readiness Strip */}
                <div
                    className={cn(
                        "flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border text-xs",
                        isOnline
                            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                            : "bg-rose-50 border-rose-200 text-rose-700"
                    )}
                >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                        {isOnline ? (
                            <IconWifi size={15} className="shrink-0" />
                        ) : (
                            <IconWifiOff size={15} className="shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                            <div className="font-bold flex items-center flex-wrap gap-1.5 leading-tight">
                                <span>{isOnline ? "Online" : "Offline"}</span>
                                {offlineReadiness && (
                                    <span
                                        className={cn(
                                            "px-2 py-0.5 rounded-full text-[10px] font-bold border",
                                            offlineReadiness.status === "ready"
                                                ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                                                : offlineReadiness.status === "partial"
                                                    ? "bg-amber-100 text-amber-700 border-amber-200"
                                                    : offlineReadiness.status === "not-ready"
                                                        ? "bg-rose-100 text-rose-700 border-rose-200"
                                                        : "bg-blue-100 text-blue-700 border-blue-200"
                                        )}
                                    >
                                        {offlineReadiness.status === "ready"
                                            ? "Offline Siap"
                                            : offlineReadiness.status === "partial"
                                                ? "Offline Parsial"
                                                : offlineReadiness.status === "not-ready"
                                                    ? "Offline Belum Siap"
                                                    : offlineReadiness.status === "dev-mode"
                                                        ? "Dev Mode"
                                                        : "Memeriksa..."}
                                    </span>
                                )}
                            </div>
                            <p className="text-[11px] opacity-85 truncate mt-0.5">
                                {offlineReadiness
                                    ? `${offlineReadiness.productsCount.toLocaleString("id-ID")} produk · ${offlineReadiness.membersCount.toLocaleString("id-ID")} member lokal`
                                    : isOnline
                                        ? "Koneksi tersedia — Centang & kirim ke server."
                                        : "Koneksi offline — Pengiriman ditunda."}
                            </p>
                        </div>
                    </div>

                    {onCatalogSyncRequest && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isCatalogSyncing || !isOnline}
                            onClick={onCatalogSyncRequest}
                            className="h-9 sm:h-8 px-2.5 sm:px-3 text-[11px] font-bold rounded-lg bg-white border-emerald-200 text-emerald-700 hover:bg-emerald-100/70 shrink-0 cursor-pointer"
                            title="Sinkronkan Katalog Offline"
                        >
                            <IconRefresh
                                size={13}
                                className={cn("sm:mr-1.5", isCatalogSyncing && "animate-spin")}
                            />
                            <span className="sm:hidden ml-1">
                                {isCatalogSyncing ? "Sync..." : "Sync"}
                            </span>
                            <span className="hidden sm:inline">
                                {isCatalogSyncing ? "Menyinkronkan..." : "Sinkronkan Katalog"}
                            </span>
                        </Button>
                    )}
                </div>

                {catalogProgress?.isSyncing && (
                    <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                        <div className="flex justify-between text-[10px] font-bold text-slate-600">
                            <span className="truncate">{catalogProgress.message || "Menyinkronkan data..."}</span>
                            <span className="shrink-0 ml-2">{catalogProgress.percent}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-emerald-500 transition-all duration-300 rounded-full"
                                style={{ width: `${catalogProgress.percent}%` }}
                            />
                        </div>
                    </div>
                )}

                {/* Summary Chips & Responsive Action Controls */}
                <div id="offline-pending-summary" className="space-y-2.5">
                    <div className="grid grid-cols-3 gap-1.5 sm:flex sm:items-center sm:gap-2">
                        <div className="flex items-center justify-center sm:justify-start gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200/70 text-[11px] font-semibold text-amber-800">
                            <span className="sm:hidden">Belum</span>
                            <span className="hidden sm:inline">Belum dikirim</span>
                            <span className="font-black text-amber-600 tabular-nums">{pendingCount}</span>
                        </div>
                        <div className="flex items-center justify-center sm:justify-start gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200/70 text-[11px] font-semibold text-rose-800">
                            <span>Gagal</span>
                            <span className="font-black text-rose-600 tabular-nums">{failedCount}</span>
                        </div>
                        <div className="flex items-center justify-center sm:justify-start gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200/70 text-[11px] font-semibold text-emerald-800">
                            <span>Terkirim</span>
                            <span className="font-black text-emerald-600 tabular-nums">{syncedCount}</span>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        {/* Primary Sync & Refresh Row */}
                        <div className="flex items-center gap-1.5 sm:order-2">
                            <Button
                                id="btn-sync-selected"
                                onClick={handleSyncSelected}
                                disabled={!isOnline || isSyncing || selectedUids.size === 0}
                                className="flex-1 sm:flex-none h-9 sm:h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer border-none disabled:opacity-50"
                            >
                                <IconCloudUpload size={14} />
                                <span>Kirim Terpilih ({selectedUids.size})</span>
                            </Button>
                            <Button
                                variant="outline"
                                onClick={loadRecords}
                                disabled={isLoading}
                                className="h-9 sm:h-8 px-2.5 text-xs border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer shrink-0"
                            >
                                <IconRefresh size={14} className={cn(isLoading && "animate-spin")} />
                                <span>Refresh</span>
                            </Button>
                        </div>

                        {/* Secondary Backup Row */}
                        <div className="grid grid-cols-2 gap-1.5 sm:flex sm:items-center sm:order-1">
                            <Button
                                variant="outline"
                                onClick={handleExportBackup}
                                disabled={isLoading || records.length === 0}
                                className="h-9 sm:h-8 w-full sm:w-auto text-xs border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                            >
                                <IconDownload size={14} />
                                <span>Ekspor Backup</span>
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => document.getElementById("import-offline-backup")?.click()}
                                disabled={isLoading}
                                className="h-9 sm:h-8 w-full sm:w-auto text-xs border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                            >
                                <IconUpload size={14} />
                                <span>Impor Backup</span>
                            </Button>
                            <input
                                type="file"
                                id="import-offline-backup"
                                accept=".json"
                                onChange={handleImportBackup}
                                className="hidden"
                            />
                        </div>
                    </div>
                </div>

                {/* Table Container */}
                <div id="offline-transactions-table-wrap" className="min-w-0">
                    <OfflineTransactionsTable
                        records={records}
                        isLoading={isLoading}
                        selectedUids={selectedUids}
                        syncableRecords={syncableRecords}
                        isAllSelected={isAllSelected}
                        onSelectAllToggle={handleSelectAllToggle}
                        onRowSelectToggle={handleRowSelectToggle}
                        onDeleteClick={setDeleteTarget}
                    />
                </div>

                {/* Footer notes */}
                <div className="px-3 py-2 text-[11px] leading-relaxed text-slate-500 bg-slate-50 rounded-xl border border-slate-100">
                    * Transaksi offline yang belum dikirim harus disinkronisasi sebelum menutup shift laci kasir terminal ini.
                </div>
            </div>

            <ConfirmDialog
                open={!!deleteTarget}
                onOpenChange={(open) => !open && setDeleteTarget(null)}
                title={
                    deleteTarget?.recordType === "debt_payment"
                        ? "Hapus Pembayaran Hutang Offline"
                        : "Hapus Transaksi Offline"
                }
                description={
                    deleteTarget ? (
                        <div className="space-y-2 text-left">
                            <p>
                                Apakah Anda yakin ingin menghapus{" "}
                                {deleteTarget.recordType === "debt_payment"
                                    ? "pembayaran hutang offline"
                                    : "transaksi offline"}{" "}
                                ini?
                            </p>
                            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-[10px] space-y-1 font-medium text-slate-600">
                                <div><span className="font-bold">UID:</span> {deleteTarget.uid}</div>
                                <div><span className="font-bold">Waktu:</span> {formatToReadableDateTime(deleteTarget.timestamp)}</div>
                                <div>
                                    <span className="font-bold">
                                        {deleteTarget.recordType === "debt_payment" ? "Jumlah Bayar:" : "Total:"}
                                    </span>{" "}
                                    {formatRupiah(
                                        deleteTarget.recordType === "debt_payment"
                                            ? deleteTarget.amount
                                            : deleteTarget.receiptData?.total ?? 0
                                    )}
                                </div>
                                {deleteTarget.recordType === "debt_payment" && (
                                    <div><span className="font-bold">Member:</span> {deleteTarget.member_nama}</div>
                                )}
                                <div><span className="font-bold">Status:</span> {deleteTarget.status === "synced" ? "Sudah Terkirim" : "Belum Terkirim / Gagal"}</div>
                            </div>
                            {deleteTarget.status !== "synced" && (
                                <p className="text-rose-600 font-bold text-[10px] border border-rose-100 bg-rose-50/50 p-2 rounded-lg leading-relaxed">
                                    {deleteTarget.recordType === "debt_payment"
                                        ? "Peringatan: Pembayaran hutang ini belum terkirim ke server. Menghapus akan membatalkannya dan hutang member akan dikembalikan secara lokal."
                                        : "Peringatan: Transaksi ini belum terkirim ke server. Menghapus transaksi ini akan membatalkannya secara permanen dari antrean pengiriman lokal. Stok dan hutang member (jika ada) akan dikembalikan secara lokal."}
                                </p>
                            )}
                        </div>
                    ) : null
                }
                confirmText="Hapus"
                cancelText="Batal"
                variant="danger"
                isLoading={isDeleting}
                onConfirm={handleDeleteConfirm}
            />
        </BaseDialog>
    );
}
