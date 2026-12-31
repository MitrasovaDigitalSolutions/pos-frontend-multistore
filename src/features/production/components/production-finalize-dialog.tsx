"use client";

import { useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CommandSelect } from "@/components/ui/command-select";
import { hasPermission, hasRole } from "@/constants/roles";
import { todayStr } from "@/lib/date-utils";
import { useAppRouter } from "@/hooks/use-app-router";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { useCashAccounts } from "@/features/cash/api/cash-api";
import {
    IconAlertCircle,
    IconAlertTriangle,
    IconCircleCheck,
    IconLoader2,
    IconLock,
} from "@tabler/icons-react";
import { useFinalizeProduction } from "../api/production-api";
import type { Production } from "../types";

interface ProductionFinalizeDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    productionUid: string | null;
    nomorProduksi?: string;
    production?: Production | null;
    onSuccess?: () => void;
}

export function ProductionFinalizeDialog({
    open,
    onOpenChange,
    productionUid,
    nomorProduksi,
    production,
    onSuccess,
}: ProductionFinalizeDialogProps) {
    const router = useAppRouter();
    const { data: session } = useSession();
    const userRoles = session?.user?.roles || [];
    const userPermissions = session?.user?.permissions || [];

    const canManageBatchExpenses =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_expenses") ||
        hasPermission(userRoles, userPermissions, "manage_cash_accounts");

    const today = todayStr();
    const [tanggalSelesai, setTanggalSelesai] = useState<string>(today);
    const [selectedCashUid, setSelectedCashUid] = useState<string | null>(null);
    const [prevOpen, setPrevOpen] = useState<boolean>(open);
    if (open !== prevOpen) {
        setPrevOpen(open);
        if (open) {
            setTanggalSelesai(today);
            setSelectedCashUid(null);
        }
    }

    const totalBiayaTambahan = Number(production?.total_biaya_tambahan || 0);
    const hasBatchExpenses = totalBiayaTambahan > 0;
    const effectiveCashUid = selectedCashUid ?? production?.cash_account_uid ?? "";

    const { data: rawCashAccounts = [], isLoading: isLoadingCash } = useCashAccounts({
        enabled: open && hasBatchExpenses && canManageBatchExpenses,
    });

    const cashAccounts = useMemo(
        () => rawCashAccounts.filter((a) => a.tipe !== "register" && a.is_active !== false),
        [rawCashAccounts],
    );

    const cashAccountOptions = useMemo(
        () =>
            cashAccounts.map((acc) => ({
                value: acc.uid,
                label: `${acc.nama} (Saldo ${formatRupiah(Number(acc.saldo || 0))})`,
                description: acc.tipe === "bank" ? "Rekening Bank" : "Kas Utama",
            })),
        [cashAccounts],
    );

    const selectedAccount = cashAccounts.find((a) => a.uid === effectiveCashUid);
    const isBalanceInsufficient =
        hasBatchExpenses &&
        selectedAccount !== undefined &&
        Number(selectedAccount.saldo || 0) < totalBiayaTambahan;

    const finalizeMutation = useFinalizeProduction();

    const handleFinalize = () => {
        if (!productionUid) return;

        if (hasBatchExpenses) {
            if (!canManageBatchExpenses) {
                toast.error("Anda tidak memiliki izin mengelola kas/pengeluaran untuk batch ini.");
                return;
            }
            if (!effectiveCashUid) {
                toast.error("Pilih akun Kas / Bank untuk mencatat pengeluaran langsung batch.");
                return;
            }
            if (isBalanceInsufficient) {
                toast.error(`Saldo ${selectedAccount?.nama || "kas"} tidak mencukupi.`);
                return;
            }
        }

        finalizeMutation.mutate(
            {
                uid: productionUid,
                data: {
                    tanggal_selesai: tanggalSelesai || today,
                    ...(hasBatchExpenses ? { cash_account_uid: effectiveCashUid } : {}),
                },
            },
            {
                onSuccess: (res) => {
                    toast.success(res.message || "Produksi berhasil difinalisasi!");
                    onOpenChange(false);
                    onSuccess?.();
                    router.push(`/admin/manufacturing/production/${productionUid}`);
                },
                onError: (err) => {
                    toast.error(err.message || "Gagal memfinalisasi produksi.");
                },
            },
        );
    };

    const handleOpenChange = (nextOpen: boolean) => {
        if (!nextOpen) {
            setSelectedCashUid(null);
        }
        onOpenChange(nextOpen);
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="max-w-md bg-white rounded-2xl p-6 gap-0 border-slate-100 shadow-xl overflow-hidden">
                <div className="flex flex-col items-center text-center">
                    <div className="w-12 h-12 rounded-full border border-emerald-100 bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                        <IconCircleCheck size={26} stroke={2} />
                    </div>

                    <DialogHeader className="gap-1 mb-2">
                        <DialogTitle className="text-base font-bold text-slate-900">
                            Finalisasi Produksi
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500 max-w-sm leading-normal">
                            {nomorProduksi ? (
                                <span>
                                    Selesaikan draft produksi{" "}
                                    <span className="font-mono font-bold text-slate-800">
                                        #{nomorProduksi}
                                    </span>
                                    ?
                                </span>
                            ) : (
                                "Apakah Anda yakin ingin menyelesaikan draft produksi ini?"
                            )}
                        </DialogDescription>
                    </DialogHeader>
                </div>

                <div className="mt-4 space-y-4">
                    {/* Information Note */}
                    <div className="flex items-start gap-2 bg-emerald-50/60 border border-emerald-200/60 rounded-xl p-3 text-emerald-900 text-xs leading-relaxed">
                        <IconAlertCircle size={17} className="text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                            <span className="font-bold block">Pemberitahuan Sistem:</span>
                            Finalisasi akan memotong stok bahan baku, menambah stok barang bagus, mencatat
                            rugi reject ke 5-6500,{" "}
                            {hasBatchExpenses ? "memotong saldo kas untuk biaya langsung batch, " : ""}
                            dan memposting jurnal GL.
                        </div>
                    </div>

                    {/* Tanggal Selesai Picker */}
                    <div className="space-y-1.5">
                        <label htmlFor="tanggal_selesai" className="text-xs font-bold text-slate-700 block">
                            Tanggal Selesai Produksi
                        </label>
                        <Input
                            id="tanggal_selesai"
                            type="date"
                            value={tanggalSelesai}
                            onChange={(e) => setTanggalSelesai(e.target.value)}
                            className="h-10 rounded-xl border-slate-200 text-xs"
                            disabled={finalizeMutation.isPending}
                        />
                    </div>

                    {/* Sumber Kas bila draft punya biaya langsung batch */}
                    {hasBatchExpenses && (
                        canManageBatchExpenses ? (
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-bold text-slate-700">
                                        Sumber Kas / Bank *
                                    </label>
                                    <span className="text-[11px] font-mono font-bold text-indigo-700">
                                        Potong Kas: {formatRupiah(totalBiayaTambahan)}
                                    </span>
                                </div>
                                <CommandSelect
                                    value={effectiveCashUid}
                                    onChange={(val) => setSelectedCashUid(val)}
                                    options={cashAccountOptions}
                                    isLoading={isLoadingCash}
                                    placeholder="Pilih Kas Utama / Bank..."
                                    searchPlaceholder="Cari akun kas/bank..."
                                    emptyMessage="Tidak ada akun kas/bank aktif."
                                    disabled={finalizeMutation.isPending}
                                />
                                {isBalanceInsufficient && (
                                    <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1">
                                        <IconAlertTriangle size={13} /> Saldo kas tidak mencukupi.
                                    </p>
                                )}
                            </div>
                        ) : (
                            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-800">
                                <IconLock size={16} className="shrink-0 mt-0.5" />
                                <span>
                                    Draft ini memiliki pengeluaran kas{" "}
                                    <strong className="font-mono">{formatRupiah(totalBiayaTambahan)}</strong>.
                                    Membutuhkan izin <code>manage_expenses</code> / <code>manage_cash_accounts</code>{" "}
                                    untuk memfinalisasi.
                                </span>
                            </div>
                        )
                    )}
                </div>

                {/* Actions */}
                <div className="w-full flex flex-col sm:flex-row gap-2.5 mt-6">
                    <Button
                        type="button"
                        variant="outline"
                        className="w-full sm:w-auto flex-1 h-10 text-xs font-bold border-slate-200 hover:bg-slate-50 rounded-xl cursor-pointer order-2 sm:order-1"
                        onClick={() => handleOpenChange(false)}
                        disabled={finalizeMutation.isPending}
                    >
                        Batal
                    </Button>
                    <Button
                        type="button"
                        className="w-full sm:w-auto flex-1 h-10 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-sm shadow-emerald-600/20 order-1 sm:order-2"
                        onClick={handleFinalize}
                        disabled={
                            finalizeMutation.isPending ||
                            (hasBatchExpenses && (!canManageBatchExpenses || isBalanceInsufficient))
                        }
                    >
                        {finalizeMutation.isPending && (
                            <IconLoader2 size={14} className="animate-spin" />
                        )}
                        <span>{finalizeMutation.isPending ? "Menyimpan..." : "Selesaikan Produksi"}</span>
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
