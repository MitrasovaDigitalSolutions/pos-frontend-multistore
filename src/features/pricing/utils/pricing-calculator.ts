import type {
    CostCategoryChip,
    CostComponentKey,
    CostMappingBoardData,
    RoundingStep,
    SyncCostMappingItem,
} from "../types";

export interface FinalPricePreviewInput {
    finalSellingPrice: number;
    currentSellingPrice: number;
    fullCostPerUnit: number;
    targetMarginPercent: number;
    batchQty: number;
}

export type PriceRiskLevel = "loss" | "below_target" | "healthy";

export interface FinalPricePreviewResult {
    finalSellingPrice: number;
    profitPerUnit: number;
    netMarginPercent: number;
    deltaVsCurrent: number;
    deltaPercentVsCurrent: number;
    currentProfitPerUnit: number;
    currentNetMarginPercent: number;
    projectedBatchProfit: number;
    currentBatchProfit: number;
    batchProfitDelta: number;
    riskLevel: PriceRiskLevel;
}

/**
 * Round price to the nearest symmetric multiple (1, 100, 500, or 1000).
 */
export function roundSymmetricPrice(raw: number, step: RoundingStep): number {
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    if (step <= 1) return Math.round(raw);
    return Math.round(raw / step) * step;
}

/**
 * Calculate Net Margin % over Full Cost: ((sellingPrice - fullCost) / fullCost) * 100.
 */
export function calculateNetMarginPercent(
    sellingPrice: number,
    fullCost: number,
): number {
    if (!Number.isFinite(fullCost) || fullCost <= 0) return 0;
    if (!Number.isFinite(sellingPrice)) return 0;
    return Number((((sellingPrice - fullCost) / fullCost) * 100).toFixed(2));
}

/**
 * Compute live client-side impact preview as the user types a custom final selling price.
 */
export function calculateFinalPricePreview(
    input: FinalPricePreviewInput,
): FinalPricePreviewResult {
    const rawFinal = Number(input.finalSellingPrice);
    const finalSellingPrice = Number.isFinite(rawFinal) ? Math.max(0, rawFinal) : 0;
    const rawCurrent = Number(input.currentSellingPrice);
    const currentSellingPrice = Number.isFinite(rawCurrent) ? Math.max(0, rawCurrent) : 0;
    const rawFullCost = Number(input.fullCostPerUnit);
    const fullCostPerUnit = Number.isFinite(rawFullCost) ? Math.max(0, rawFullCost) : 0;
    const rawTargetMargin = Number(input.targetMarginPercent);
    const targetMarginPercent = Number.isFinite(rawTargetMargin) ? rawTargetMargin : 0;
    const batchQty = Number.isFinite(input.batchQty) && input.batchQty > 0 ? input.batchQty : 100;

    const profitPerUnit = Math.round(finalSellingPrice - fullCostPerUnit);
    const currentProfitPerUnit = Math.round(currentSellingPrice - fullCostPerUnit);

    const netMarginPercent = calculateNetMarginPercent(finalSellingPrice, fullCostPerUnit);
    const currentNetMarginPercent = calculateNetMarginPercent(currentSellingPrice, fullCostPerUnit);

    const deltaVsCurrent = Math.round(finalSellingPrice - currentSellingPrice);
    const deltaPercentVsCurrent =
        currentSellingPrice > 0
            ? Number(((deltaVsCurrent / currentSellingPrice) * 100).toFixed(2))
            : 0;

    const projectedBatchProfit = Math.round(profitPerUnit * batchQty);
    const currentBatchProfit = Math.round(currentProfitPerUnit * batchQty);
    const batchProfitDelta = projectedBatchProfit - currentBatchProfit;

    let riskLevel: PriceRiskLevel = "healthy";
    if (fullCostPerUnit > 0 && finalSellingPrice < fullCostPerUnit) {
        riskLevel = "loss";
    } else if (netMarginPercent + 0.01 < targetMarginPercent) {
        riskLevel = "below_target";
    }

    return {
        finalSellingPrice,
        profitPerUnit,
        netMarginPercent,
        deltaVsCurrent,
        deltaPercentVsCurrent,
        currentProfitPerUnit,
        currentNetMarginPercent,
        projectedBatchProfit,
        currentBatchProfit,
        batchProfitDelta,
        riskLevel,
    };
}

/**
 * Compact Indonesian Rupiah formatter for tight sub-rows (e.g., "Rp 14,6 jt", "Rp 720 rb", "Rp 44.008").
 */
export function formatCompactRupiah(amount: number | null | undefined): string {
    const val = Number(amount ?? 0);
    if (!Number.isFinite(val)) return "Rp 0";
    const abs = Math.abs(val);
    const sign = val < 0 ? "-" : "";

    if (abs >= 1_000_000_000) {
        return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace(".", ",")} M`;
    }
    if (abs >= 1_000_000) {
        return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace(".", ",")} jt`;
    }
    if (abs >= 100_000) {
        return `${sign}Rp ${Math.round(abs / 1_000)} rb`;
    }
    return `${sign}Rp ${Math.round(abs).toLocaleString("id-ID")}`;
}

/**
 * Format signed delta in Rupiah (e.g., "+Rp 2.751" or "-Rp 6.500").
 */
export function formatSignedRupiah(delta: number | null | undefined): string {
    if (delta === null || delta === undefined || !Number.isFinite(delta)) return "—";
    const rounded = Math.round(delta);
    if (rounded === 0) return "Tetap";
    const prefix = rounded > 0 ? "+Rp " : "-Rp ";
    return `${prefix}${Math.abs(rounded).toLocaleString("id-ID")}`;
}

/**
 * Format relative freshness timestamp for cached recommendations.
 */
export function formatRelativeCalculatedTime(isoDate: string | null | undefined): string {
    if (!isoDate) return "Belum dihitung";
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return "Belum dihitung";

    const diffMs = Date.now() - date.getTime();
    if (diffMs < 60_000) return "Baru saja";
    const diffMinutes = Math.floor(diffMs / 60_000);
    if (diffMinutes < 60) return `${diffMinutes} menit lalu`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours} jam lalu`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} hari lalu`;
}

/**
 * Pure immutable helper to apply optimistic cost-mapping moves to a CostMappingBoardData cache snapshot.
 */
export function applyOptimisticCostMappingMoves(
    board: CostMappingBoardData,
    moves: SyncCostMappingItem[],
): CostMappingBoardData {
    if (!moves || moves.length === 0) return board;

    const moveMap = new Map<string, SyncCostMappingItem>();
    for (const move of moves) {
        moveMap.set(move.expense_category_uid, move);
    }

    const allChips: CostCategoryChip[] = [
        ...board.components.flatMap((c) => c.categories),
        ...board.unassigned_categories,
    ];

    const byLayer: Record<CostComponentKey, CostCategoryChip[]> = {
        direct_batch_cost: [],
        monthly_overhead: [],
        raw_material_hpp: [],
    };
    const nextUnassigned: CostCategoryChip[] = [];

    for (const chip of allChips) {
        const move = moveMap.get(chip.expense_category_uid);
        const nextComponent = move ? move.cost_component : chip.cost_component;
        const nextCatatan = move && move.catatan !== undefined ? move.catatan : chip.catatan;
        const updatedChip: CostCategoryChip = {
            ...chip,
            cost_component: nextComponent,
            catatan: nextCatatan,
        };

        if (nextComponent && byLayer[nextComponent]) {
            byLayer[nextComponent].push(updatedChip);
        } else {
            nextUnassigned.push(updatedChip);
        }
    }

    const nextComponents = board.components.map((comp) => {
        const categories = byLayer[comp.key] ?? [];
        const amountWindow = categories.reduce(
            (sum, item) => sum + Number(item.amount_window || 0),
            0,
        );
        return {
            ...comp,
            categories,
            categories_count: categories.length,
            amount_window: amountWindow,
        };
    });

    const totalCategories = allChips.length;
    const unassignedCount = nextUnassigned.length;
    const assignedCount = totalCategories - unassignedCount;
    const assignedWindowTotal = nextComponents.reduce(
        (sum, comp) => sum + Number(comp.amount_window || 0),
        0,
    );
    const unassignedWindowTotal = nextUnassigned.reduce(
        (sum, item) => sum + Number(item.amount_window || 0),
        0,
    );
    const progressPercent =
        totalCategories > 0 ? Math.round((assignedCount / totalCategories) * 100) : 0;

    return {
        ...board,
        summary: {
            ...board.summary,
            total_categories: totalCategories,
            assigned_count: assignedCount,
            unassigned_count: unassignedCount,
            progress_percent: progressPercent,
            assigned_window_total: assignedWindowTotal,
            unassigned_window_total: unassignedWindowTotal,
        },
        components: nextComponents,
        unassigned_categories: nextUnassigned,
    };
}
