"use client";

import { useMemo } from "react";
import { useFormContext, type FieldPath } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormSelect } from "@/components/forms/form-select";
import { FormNominalInput } from "@/components/forms/form-nominal-input";
import { FormInput } from "@/components/forms/form-input";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import type { CashAccount } from "@/features/cash/api/cash-api";
import type { ExpenseCategory } from "@/features/expenses/types";
import { IconAlertTriangle, IconLock, IconPlus, IconTrash } from "@tabler/icons-react";
import { PRODUCTION_POLICY_NOTES } from "../../constants/production-constants";
import type {
    ProductionAdditionalCostInput,
    ProductionCreateInput,
} from "../../schemas/production-schema";
import { calculateAdditionalCostNominal } from "../../utils/production-calculator";

interface ProductionBatchExpensesCardProps {
    canManageBatchExpenses: boolean;
    fields: { id: string }[];
    watchedAdditionalCosts: ProductionAdditionalCostInput[];
    cashAccounts: CashAccount[];
    selectedCashAccount: CashAccount | null;
    isCashBalanceInsufficient: boolean;
    isLoadingCashAccounts: boolean;
    nonRecurringCategories: ExpenseCategory[];
    recurringCategories: ExpenseCategory[];
    isLoadingExpenseCategories: boolean;
    totalQtyKotor: number;
    totalPengeluaranKasBatch: number;
    onAddAdditionalCost: () => void;
    onRemoveAdditionalCost: (index: number) => void;
    disabled?: boolean;
}

export function ProductionBatchExpensesCard({
    canManageBatchExpenses,
    fields,
    watchedAdditionalCosts,
    cashAccounts,
    selectedCashAccount,
    isCashBalanceInsufficient,
    isLoadingCashAccounts,
    nonRecurringCategories,
    recurringCategories,
    isLoadingExpenseCategories,
    totalQtyKotor,
    totalPengeluaranKasBatch,
    onAddAdditionalCost,
    onRemoveAdditionalCost,
    disabled = false,
}: ProductionBatchExpensesCardProps) {
    const { setValue } = useFormContext<ProductionCreateInput>();

    const cashAccountOptions = useMemo(
        () =>
            cashAccounts.map((acc) => ({
                value: acc.uid,
                label: `${acc.nama} (Saldo ${formatRupiah(Number(acc.saldo || 0))})`,
                description: acc.tipe === "bank" ? "Rekening Bank" : "Kas Utama",
            })),
        [cashAccounts],
    );

    const categoryOptions = useMemo(
        () => [
            ...nonRecurringCategories.map((cat) => ({
                value: cat.uid,
                label: cat.nama,
                description: cat.coa ? `${cat.coa.kode} — ${cat.coa.nama}` : "Biaya per Batch",
            })),
            ...recurringCategories.map((cat) => ({
                value: cat.uid,
                label: `${cat.nama} (Rutin Bulanan)`,
                description: cat.coa
                    ? `${cat.coa.kode} · Kategori rutin (hindari double count)`
                    : "Kategori rutin bulanan",
            })),
        ],
        [nonRecurringCategories, recurringCategories],
    );

    if (!canManageBatchExpenses) {
        if (fields.length === 0) {
            return null;
        }
        return (
            <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 flex items-start gap-2.5 text-xs text-slate-600">
                <IconLock size={16} className="text-slate-500 shrink-0 mt-0.5" />
                <div>
                    <p className="font-bold text-slate-800">
                        Pengeluaran Langsung Batch Terkunci ({fields.length} item ·{" "}
                        {formatRupiah(totalPengeluaranKasBatch)})
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                        Akun Anda hanya memiliki izin produksi. Perubahan/finalisasi pengeluaran kas batch membutuhkan izin{" "}
                        <code>manage_expenses</code> atau <code>manage_cash_accounts</code>.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
            {/* Header Card 3 */}
            <div className="px-4 py-3 bg-indigo-50/70 border-b border-indigo-200/50 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                        3
                    </span>
                    <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                            Pengeluaran Langsung Batch (Potong Kas)
                        </h3>
                    </div>
                </div>
                <span className="text-xs sm:text-sm font-extrabold text-indigo-900 font-mono shrink-0">
                    {formatRupiah(totalPengeluaranKasBatch)}
                </span>
            </div>

            <div className="p-3.5 space-y-3">
                {/* Baris Sumber Kas + Tambah Biaya */}
                <div className="flex flex-col sm:flex-row sm:items-end gap-2">
                    <div className="flex-1 min-w-0">
                        {fields.length > 0 ? (
                            <FormSelect<ProductionCreateInput>
                                name="cash_account_uid"
                                label="Sumber Kas / Bank (Non-Laci Kasir) *"
                                options={cashAccountOptions}
                                isLoading={isLoadingCashAccounts}
                                placeholder="Pilih Kas Utama / Bank..."
                                searchPlaceholder="Cari akun kas atau bank..."
                                emptyMessage="Tidak ada akun Kas/Bank aktif."
                                disabled={disabled}
                                clearable={true}
                            />
                        ) : (
                            <p className="text-[11px] text-slate-500 leading-snug py-1">
                                Opsional · Khusus biaya per batch yang dibayar langsung dari kas (jasa pihak ketiga, upah proses, kemasan).
                            </p>
                        )}
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onAddAdditionalCost}
                        disabled={disabled}
                        className="h-9 sm:h-10 px-3 rounded-xl border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-800 font-bold text-xs gap-1.5 shrink-0 cursor-pointer"
                    >
                        <IconPlus size={14} />
                        <span>Tambah Biaya</span>
                    </Button>
                </div>

                {/* Alert Saldo Kas Kurang */}
                {isCashBalanceInsufficient && selectedCashAccount && (
                    <div className="p-2.5 px-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-xs text-rose-800">
                        <IconAlertTriangle size={15} className="text-rose-600 shrink-0" />
                        <span>
                            Saldo <strong>{selectedCashAccount.nama}</strong> (
                            {formatRupiah(Number(selectedCashAccount.saldo || 0))}) lebih kecil dari total biaya batch (
                            {formatRupiah(totalPengeluaranKasBatch)}).
                        </span>
                    </div>
                )}

                {/* Daftar Baris Biaya */}
                {fields.length === 0 ? (
                    <div className="py-5 px-4 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/40 text-[11px] text-slate-400">
                        Tidak ada pengeluaran kas langsung pada batch ini. Klik{" "}
                        <strong className="text-indigo-700">+ Tambah Biaya</strong> bila ada biaya jasa pihak ketiga, upah proses, atau kemasan.
                    </div>
                ) : (
                    <div className="space-y-2.5">
                        {fields.map((field, idx) => {
                            const costItem = watchedAdditionalCosts[idx];
                            const tipeHitung = costItem?.tipe_hitung || "per_unit";
                            const rowSubtotal = calculateAdditionalCostNominal(
                                costItem || { tipe_hitung: "per_unit", tarif: 0, nominal: 0 },
                                totalQtyKotor,
                            );

                            return (
                                <div
                                    key={field.id}
                                    className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/60 space-y-2"
                                >
                                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                                        {/* Kategori Pengeluaran */}
                                        <div className="sm:col-span-4">
                                            <FormSelect<ProductionCreateInput>
                                                name={`additional_costs.${idx}.expense_category_uid` as FieldPath<ProductionCreateInput>}
                                                label="Kategori Pengeluaran *"
                                                options={categoryOptions}
                                                isLoading={isLoadingExpenseCategories}
                                                placeholder="Pilih kategori..."
                                                searchPlaceholder="Cari kategori biaya..."
                                                emptyMessage="Kategori pengeluaran belum tersedia."
                                                disabled={disabled}
                                            />
                                        </div>

                                        {/* Segmented Toggle: Per Barang Jadi | Total */}
                                        <div className="sm:col-span-4 space-y-1.5">
                                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                                                Metode Hitung
                                            </span>
                                            <div className="grid grid-cols-[1.45fr_1fr] p-0.5 gap-0.5 rounded-xl bg-slate-200/70 border border-slate-200 h-9">
                                                <button
                                                    type="button"
                                                    disabled={disabled}
                                                    onClick={() => {
                                                        setValue(`additional_costs.${idx}.tipe_hitung`, "per_unit", {
                                                            shouldDirty: true,
                                                            shouldValidate: true,
                                                        });
                                                    }}
                                                    className={`px-2 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                                                        tipeHitung === "per_unit"
                                                            ? "bg-indigo-600 text-white shadow-xs"
                                                            : "text-slate-600 hover:text-slate-900"
                                                    }`}
                                                >
                                                    Per Barang Jadi
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={disabled}
                                                    onClick={() => {
                                                        setValue(`additional_costs.${idx}.tipe_hitung`, "total", {
                                                            shouldDirty: true,
                                                            shouldValidate: true,
                                                        });
                                                    }}
                                                    className={`px-2 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                                                        tipeHitung === "total"
                                                            ? "bg-indigo-600 text-white shadow-xs"
                                                            : "text-slate-600 hover:text-slate-900"
                                                    }`}
                                                >
                                                    Total
                                                </button>
                                            </div>
                                        </div>

                                        {/* Input Tarif / Nominal */}
                                        <div className="sm:col-span-3">
                                            {tipeHitung === "per_unit" ? (
                                                <FormNominalInput<ProductionCreateInput>
                                                    name={`additional_costs.${idx}.tarif` as FieldPath<ProductionCreateInput>}
                                                    label="Tarif / Unit (Rp)"
                                                    placeholder="0"
                                                    disabled={disabled}
                                                    className="h-9 text-xs font-mono text-right font-bold bg-white"
                                                />
                                            ) : (
                                                <FormNominalInput<ProductionCreateInput>
                                                    name={`additional_costs.${idx}.nominal` as FieldPath<ProductionCreateInput>}
                                                    label="Nominal Total (Rp)"
                                                    placeholder="0"
                                                    disabled={disabled}
                                                    className="h-9 text-xs font-mono text-right font-bold bg-white"
                                                />
                                            )}
                                        </div>

                                        {/* Delete Row */}
                                        <div className="sm:col-span-1 flex justify-end">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => onRemoveAdditionalCost(idx)}
                                                disabled={disabled}
                                                className="h-9 w-9 p-0 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-xl cursor-pointer"
                                                title="Hapus Biaya"
                                            >
                                                <IconTrash size={14} />
                                            </Button>
                                        </div>
                                    </div>

                                    {/* Catatan Opsional & Preview Subtotal Baris */}
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                                        <div className="flex-1 min-w-0">
                                            <FormInput<ProductionCreateInput>
                                                name={`additional_costs.${idx}.nama_biaya` as FieldPath<ProductionCreateInput>}
                                                placeholder="Keterangan opsional (cth: Jasa vendor / kemasan)..."
                                                disabled={disabled}
                                                className="h-8.5 text-[11px] bg-white"
                                            />
                                        </div>
                                        <div className="flex items-center justify-between sm:justify-end gap-2 text-right shrink-0">
                                            <span className="text-[10px] text-slate-500 font-medium">
                                                {tipeHitung === "per_unit"
                                                    ? `× ${totalQtyKotor} unit`
                                                    : "Total batch"}
                                            </span>
                                            <span className="text-xs font-extrabold font-mono text-slate-900 bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
                                                {formatRupiah(rowSubtotal)}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                <p className="text-[10px] text-slate-400 leading-snug pt-0.5">
                    {PRODUCTION_POLICY_NOTES.batchExpensesHint}
                </p>
            </div>
        </div>
    );
}
