"use client";

import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import {
    IconArrowsExchange,
    IconChevronDown,
    IconGripVertical,
    IconLayersLinked,
} from "@tabler/icons-react";
import { COST_LAYER_META, COST_LAYER_ORDER } from "../../constants/pricing-constants";
import type { CostCategoryChip, CostComponentKey } from "../../types";

interface DraggableExpenseChipProps {
    chip: CostCategoryChip;
    canEdit: boolean;
    isSyncing?: boolean;
    isOverlay?: boolean;
    onMoveToLayer?: (categoryUid: string, targetLayer: CostComponentKey | null) => void;
}

export function DraggableExpenseChip({
    chip,
    canEdit,
    isSyncing = false,
    isOverlay = false,
    onMoveToLayer,
}: DraggableExpenseChipProps) {
    const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
        id: `expense-cat-${chip.expense_category_uid}`,
        data: { chip },
        disabled: !canEdit || isSyncing,
    });

    const style = transform ? { transform: CSS.Translate.toString(transform) } : undefined;

    if (isOverlay) {
        return (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white shadow-xl ring-2 ring-emerald-500/30 cursor-grabbing scale-[1.02] z-50">
                <IconGripVertical size={14} className="opacity-80 shrink-0" />
                <span>{chip.nama}</span>
                <span className="font-mono text-[11px] bg-white/20 px-1.5 py-0.5 rounded-md">
                    {formatRupiah(chip.amount_window)}
                </span>
            </div>
        );
    }

    const otherLayers = COST_LAYER_ORDER.filter((key) => key !== chip.cost_component);

    return (
        <div
            ref={setNodeRef}
            style={style}
            {...(canEdit ? attributes : {})}
            {...(canEdit ? listeners : {})}
            data-testid={`expense-chip-${chip.expense_category_uid}`}
            className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-xs transition-all select-none ${
                isDragging
                    ? "opacity-35 border-dashed border-slate-300 bg-slate-100"
                    : isSyncing
                      ? "bg-slate-50 border-slate-200 text-slate-400 opacity-70 cursor-wait"
                      : canEdit
                        ? "bg-white border-slate-200/90 text-slate-800 hover:border-emerald-400 hover:shadow-2xs cursor-grab active:cursor-grabbing"
                        : "bg-slate-50/70 border-slate-200/80 text-slate-700"
            }`}
        >
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
                {canEdit && (
                    <IconGripVertical size={13} className="text-slate-400 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 truncate">{chip.nama}</span>
                        <span className="font-mono text-[11px] font-bold text-slate-700 tabular-nums shrink-0">
                            {formatRupiah(chip.amount_window)}
                        </span>
                    </div>
                    {(chip.coa?.kode || chip.is_recurring) && (
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 truncate">
                            {chip.is_recurring && (
                                <span className="font-semibold text-slate-500">Rutin</span>
                            )}
                            {chip.coa?.kode && (
                                <span className="truncate">
                                    {chip.is_recurring ? "· " : ""}
                                    {chip.coa.kode} {chip.coa.nama}
                                </span>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {canEdit && onMoveToLayer && (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <button
                            type="button"
                            disabled={isSyncing}
                            onClick={(e) => e.stopPropagation()}
                            onPointerDown={(e) => e.stopPropagation()}
                            aria-label={`Pindahkan ${chip.nama}`}
                            data-testid={`move-chip-${chip.expense_category_uid}`}
                            className="h-9 w-8 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 border border-transparent hover:border-emerald-200 transition-colors shrink-0 inline-flex items-center justify-center cursor-pointer disabled:opacity-40"
                            title="Pindah lapisan"
                        >
                            <IconChevronDown size={14} />
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-60 bg-white border-slate-200">
                        <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Pindahkan ke:
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        {otherLayers.map((layerKey) => (
                            <DropdownMenuItem
                                key={layerKey}
                                disabled={isSyncing}
                                onClick={() => onMoveToLayer(chip.expense_category_uid, layerKey)}
                                className="cursor-pointer text-xs font-semibold py-2"
                            >
                                <IconLayersLinked size={14} className="mr-2 text-emerald-600 shrink-0" />
                                <span>{COST_LAYER_META[layerKey].title}</span>
                            </DropdownMenuItem>
                        ))}
                        {chip.cost_component !== null && (
                            <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                    disabled={isSyncing}
                                    onClick={() => onMoveToLayer(chip.expense_category_uid, null)}
                                    className="cursor-pointer text-xs font-semibold text-rose-600 focus:text-rose-600 py-2"
                                >
                                    <IconArrowsExchange size={14} className="mr-2 shrink-0" />
                                    <span>Keluarkan (Kecualikan)</span>
                                </DropdownMenuItem>
                            </>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            )}
        </div>
    );
}
