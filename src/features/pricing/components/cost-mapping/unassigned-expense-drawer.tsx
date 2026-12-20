"use client";

import { useDroppable } from "@dnd-kit/core";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Scrollable } from "@/components/ui/scrollable";
import {
    IconCheckbox,
    IconInbox,
    IconLayersLinked,
    IconLoader2,
    IconSearch,
    IconSquare,
} from "@tabler/icons-react";
import { COST_LAYER_META, COST_LAYER_ORDER } from "../../constants/pricing-constants";
import type { CostCategoryChip, CostComponentKey } from "../../types";
import { InfoTooltip } from "../shared/info-tooltip";
import { DraggableExpenseChip } from "./draggable-expense-chip";

interface UnassignedExpenseDrawerProps {
    categories: CostCategoryChip[];
    searchQuery: string;
    onSearchChange: (q: string) => void;
    selectedUids: string[];
    onToggleSelect: (uid: string) => void;
    onToggleSelectAll: () => void;
    onBulkAssign: (targetLayer: CostComponentKey) => void;
    onMoveToLayer: (categoryUid: string, targetLayer: CostComponentKey | null) => void;
    canEdit: boolean;
    isSyncing?: boolean;
}

export function UnassignedExpenseDrawer({
    categories,
    searchQuery,
    onSearchChange,
    selectedUids,
    onToggleSelect,
    onToggleSelectAll,
    onBulkAssign,
    onMoveToLayer,
    canEdit,
    isSyncing = false,
}: UnassignedExpenseDrawerProps) {
    const { isOver, setNodeRef } = useDroppable({
        id: "unassigned",
    });

    const isAllSelected =
        categories.length > 0 && selectedUids.length === categories.length;

    return (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-3 space-y-2.5 shadow-2xs lg:sticky lg:top-[84px]">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <div className="flex items-center gap-1.5 min-w-0">
                    <IconInbox size={15} className="text-slate-500 shrink-0" />
                    <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider truncate">
                        Dikecualikan
                    </h2>
                    <InfoTooltip
                        ariaLabel="Info daftar dikecualikan"
                        content="Pembelian aset, renovasi, bahan baku stok gudang, atau pengeluaran non-produksi biarkan di daftar ini agar tidak masuk hitungan harga."
                    />
                </div>
                <span className="text-[11px] font-extrabold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full shrink-0">
                    {categories.length}
                </span>
            </div>

            <div className="relative">
                <IconSearch
                    size={13}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <Input
                    placeholder="Cari kategori..."
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    className="pl-8 h-9 text-xs md:text-xs rounded-xl border-slate-200 bg-slate-50/50"
                />
            </div>

            {canEdit && categories.length > 0 && (
                <div className="flex items-center justify-between gap-2 bg-slate-50 px-2 py-1.5 rounded-xl border border-slate-200/70">
                    <button
                        type="button"
                        onClick={onToggleSelectAll}
                        disabled={isSyncing}
                        className="h-8 px-1 flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer disabled:opacity-50"
                    >
                        {isAllSelected ? (
                            <IconCheckbox size={15} className="text-emerald-600" />
                        ) : (
                            <IconSquare size={15} className="text-slate-400" />
                        )}
                        <span>
                            {selectedUids.length > 0
                                ? `${selectedUids.length} Dipilih`
                                : "Pilih Semua"}
                        </span>
                    </button>

                    {selectedUids.length > 0 && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={isSyncing}
                                    className="h-8 px-2.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer"
                                >
                                    {isSyncing ? (
                                        <>
                                            <IconLoader2 size={12} className="animate-spin mr-1" />
                                            <span>Simpan...</span>
                                        </>
                                    ) : (
                                        <span>Pindah ({selectedUids.length})</span>
                                    )}
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-60 bg-white border-slate-200">
                                <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Masukkan ke Lapisan:
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                {COST_LAYER_ORDER.map((layerKey) => (
                                    <DropdownMenuItem
                                        key={layerKey}
                                        disabled={isSyncing}
                                        onClick={() => onBulkAssign(layerKey)}
                                        className="cursor-pointer text-xs font-semibold py-2"
                                    >
                                        <IconLayersLinked
                                            size={14}
                                            className="mr-2 text-emerald-600 shrink-0"
                                        />
                                        <span>{COST_LAYER_META[layerKey].title}</span>
                                    </DropdownMenuItem>
                                ))}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </div>
            )}

            <div
                ref={setNodeRef}
                data-testid="dropzone-unassigned"
                className={`min-h-[200px] rounded-xl p-1.5 border transition-all ${
                    isOver
                        ? "border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/40"
                        : "border-slate-200/70 bg-slate-50/50"
                }`}
            >
                <Scrollable className="max-h-[440px]">
                    {categories.length > 0 ? (
                        <div className="space-y-1.5 pr-0.5">
                            {categories.map((cat) => (
                                <div key={cat.expense_category_uid} className="flex items-center gap-1.5">
                                    {canEdit && (
                                        <button
                                            type="button"
                                            disabled={isSyncing}
                                            onClick={() => onToggleSelect(cat.expense_category_uid)}
                                            aria-label={`Pilih ${cat.nama}`}
                                            className="h-9 w-6 flex items-center justify-center text-slate-400 hover:text-emerald-600 cursor-pointer shrink-0 disabled:opacity-50"
                                        >
                                            {selectedUids.includes(cat.expense_category_uid) ? (
                                                <IconCheckbox size={15} className="text-emerald-600" />
                                            ) : (
                                                <IconSquare size={15} className="text-slate-300" />
                                            )}
                                        </button>
                                    )}
                                    <div className="flex-1 min-w-0">
                                        <DraggableExpenseChip
                                            chip={cat}
                                            canEdit={canEdit}
                                            isSyncing={isSyncing}
                                            onMoveToLayer={onMoveToLayer}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="h-36 flex flex-col items-center justify-center text-center p-3">
                            <IconInbox size={24} className="text-slate-300 mb-1" />
                            <span className="text-xs font-bold text-slate-500">
                                {isOver
                                    ? "Lepas untuk mengecualikan..."
                                    : "Semua kategori sudah dipetakan"}
                            </span>
                        </div>
                    )}
                </Scrollable>
            </div>
        </div>
    );
}
