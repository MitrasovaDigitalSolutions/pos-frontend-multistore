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
import { Scrollable } from "@/components/ui/scrollable";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { IconPlus } from "@tabler/icons-react";
import { COST_LAYER_META } from "../../constants/pricing-constants";
import type { CostCategoryChip, CostComponentKey } from "../../types";
import { InfoTooltip } from "../shared/info-tooltip";
import { DraggableExpenseChip } from "./draggable-expense-chip";

interface CostLayerCardProps {
    layerKey: CostComponentKey;
    categories: CostCategoryChip[];
    unassignedCategories: CostCategoryChip[];
    amountWindow: number;
    canEdit: boolean;
    isSyncing?: boolean;
    onMoveToLayer: (categoryUid: string, targetLayer: CostComponentKey | null) => void;
}

export function CostLayerCard({
    layerKey,
    categories,
    unassignedCategories,
    amountWindow,
    canEdit,
    isSyncing = false,
    onMoveToLayer,
}: CostLayerCardProps) {
    const meta = COST_LAYER_META[layerKey];
    const { isOver, setNodeRef } = useDroppable({
        id: layerKey,
    });

    return (
        <div
            ref={setNodeRef}
            data-testid={`dropzone-${layerKey}`}
            className={`rounded-2xl p-3 sm:p-3.5 transition-all flex flex-col gap-2.5 shadow-2xs ${
                meta.isOptional ? "border-2 border-dashed" : "border"
            } ${
                isOver
                    ? "border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/40"
                    : `${meta.accentBorderClass} bg-white`
            }`}
        >
            <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                        {meta.title}
                    </h3>
                    <InfoTooltip
                        ariaLabel={`Penjelasan ${meta.title}`}
                        content={`${meta.subtitle}. ${meta.sourceLabel}.`}
                    />
                    {meta.antiDoubleCountNote && (
                        <InfoTooltip
                            variant="warning"
                            label="Opsional · Anti Double-Count"
                            ariaLabel="Peringatan Anti Penghitungan Ganda"
                            testId="anti-double-count-tooltip"
                            content={meta.antiDoubleCountNote}
                        />
                    )}
                    <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${meta.accentBadgeClass}`}
                    >
                        {categories.length}
                    </span>
                </div>

                <div className="text-right shrink-0">
                    <span className="text-xs sm:text-sm font-extrabold font-mono text-slate-900 tabular-nums">
                        {formatRupiah(amountWindow)}
                    </span>
                </div>
            </div>

            <div className="space-y-1.5 min-h-[64px]">
                {categories.length > 0 ? (
                    categories.map((chip) => (
                        <DraggableExpenseChip
                            key={chip.expense_category_uid}
                            chip={chip}
                            canEdit={canEdit}
                            isSyncing={isSyncing}
                            onMoveToLayer={onMoveToLayer}
                        />
                    ))
                ) : (
                    <div
                        className={`h-16 rounded-xl border border-dashed flex items-center justify-center text-center px-3 text-[11px] ${
                            isOver
                                ? "border-emerald-400 bg-emerald-50/60 text-emerald-700 font-bold"
                                : "border-slate-200 bg-slate-50/50 text-slate-400"
                        }`}
                    >
                        {isOver
                            ? `Lepas ke ${meta.shortLabel}`
                            : canEdit
                              ? "Tarik kategori ke sini atau klik + Tambah"
                              : "Belum ada kategori"}
                    </div>
                )}
            </div>

            {canEdit && unassignedCategories.length > 0 && (
                <div className="flex justify-end">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isSyncing}
                                className="h-9 px-2.5 rounded-xl border-slate-200 text-xs font-bold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 gap-1 cursor-pointer"
                            >
                                <IconPlus size={13} />
                                <span>Tambah</span>
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-60 bg-white border-slate-200">
                            <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Pilih Kategori:
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <Scrollable className="max-h-52">
                                {unassignedCategories.map((cat) => (
                                    <DropdownMenuItem
                                        key={cat.expense_category_uid}
                                        disabled={isSyncing}
                                        onClick={() => onMoveToLayer(cat.expense_category_uid, layerKey)}
                                        className="cursor-pointer text-xs font-semibold flex items-center justify-between gap-2 py-2"
                                    >
                                        <span className="truncate">{cat.nama}</span>
                                        <span className="font-mono text-[11px] text-slate-500 shrink-0">
                                            {formatRupiah(cat.amount_window)}
                                        </span>
                                    </DropdownMenuItem>
                                ))}
                            </Scrollable>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            )}
        </div>
    );
}
