import { describe, expect, it } from "vitest";
import type { CostMappingBoardData } from "../types";
import {
    applyOptimisticCostMappingMoves,
    calculateFinalPricePreview,
    calculateNetMarginPercent,
    formatCompactRupiah,
    formatSignedRupiah,
    roundSymmetricPrice,
} from "../utils/pricing-calculator";

describe("pricing-calculator", () => {
    it("rounds prices symmetrically for steps 1, 100, 500, and 1000", () => {
        expect(roundSymmetricPrice(53240, 1)).toBe(53240);
        expect(roundSymmetricPrice(53240, 100)).toBe(53200);
        expect(roundSymmetricPrice(53260, 100)).toBe(53300);
        expect(roundSymmetricPrice(53333, 500)).toBe(53500);
        expect(roundSymmetricPrice(53249, 500)).toBe(53000);
        expect(roundSymmetricPrice(53600, 1000)).toBe(54000);
        expect(roundSymmetricPrice(53400, 1000)).toBe(53000);
        expect(roundSymmetricPrice(0, 500)).toBe(0);
    });

    it("calculates net margin percentage safely including zero full cost", () => {
        expect(calculateNetMarginPercent(50000, 0)).toBe(0);
        expect(calculateNetMarginPercent(53500, 44008)).toBe(21.57);
        expect(calculateNetMarginPercent(52000, 44008)).toBe(18.16);
    });

    it("computes live final price impact with healthy, below_target, and loss risk levels", () => {
        const healthy = calculateFinalPricePreview({
            finalSellingPrice: 54000,
            currentSellingPrice: 50000,
            fullCostPerUnit: 44008,
            targetMarginPercent: 21.19,
            batchQty: 100,
        });
        expect(healthy.riskLevel).toBe("healthy");
        expect(healthy.profitPerUnit).toBe(9992);
        expect(healthy.projectedBatchProfit).toBe(999200);
        expect(healthy.deltaVsCurrent).toBe(4000);

        const belowTarget = calculateFinalPricePreview({
            finalSellingPrice: 52000,
            currentSellingPrice: 50000,
            fullCostPerUnit: 44008,
            targetMarginPercent: 21.19,
            batchQty: 100,
        });
        expect(belowTarget.riskLevel).toBe("below_target");
        expect(belowTarget.netMarginPercent).toBe(18.16);

        const loss = calculateFinalPricePreview({
            finalSellingPrice: 40000,
            currentSellingPrice: 50000,
            fullCostPerUnit: 44008,
            targetMarginPercent: 21.19,
            batchQty: 50,
        });
        expect(loss.riskLevel).toBe("loss");
        expect(loss.profitPerUnit).toBe(-4008);
        expect(loss.projectedBatchProfit).toBe(-200400);
    });

    it("formats compact and signed Rupiah cleanly", () => {
        expect(formatCompactRupiah(14600000)).toBe("Rp 14,6 jt");
        expect(formatCompactRupiah(720000)).toBe("Rp 720 rb");
        expect(formatCompactRupiah(44008)).toBe("Rp 44.008");
        expect(formatSignedRupiah(3500)).toBe("+Rp 3.500");
        expect(formatSignedRupiah(-6500)).toBe("-Rp 6.500");
        expect(formatSignedRupiah(0)).toBe("Tetap");
        expect(formatSignedRupiah(null)).toBe("—");
    });

    it("applies optimistic cost-mapping moves without mutating original board", () => {
        const board: CostMappingBoardData = {
            lookback_days: 30,
            window_start: "2026-11-18",
            window_end: "2026-12-18",
            summary: {
                total_layers: 3,
                total_categories: 3,
                assigned_count: 1,
                unassigned_count: 2,
                progress_percent: 33,
                assigned_window_total: 5000000,
                unassigned_window_total: 4200000,
            },
            components: [
                {
                    key: "direct_batch_cost",
                    order: 1,
                    name: "Biaya Proses per Batch",
                    primary_source: "batch",
                    description: "",
                    safety_note: null,
                    categories_count: 1,
                    amount_window: 5000000,
                    categories: [
                        {
                            expense_category_uid: "cat-1",
                            nama: "Sablon",
                            keterangan: null,
                            is_recurring: false,
                            coa: null,
                            amount_window: 5000000,
                            cost_component: "direct_batch_cost",
                            catatan: null,
                        },
                    ],
                },
                {
                    key: "monthly_overhead",
                    order: 2,
                    name: "Operasional Bulanan",
                    primary_source: "overhead",
                    description: "",
                    safety_note: null,
                    categories_count: 0,
                    amount_window: 0,
                    categories: [],
                },
                {
                    key: "raw_material_hpp",
                    order: 3,
                    name: "Tambahan Penunjang",
                    primary_source: "raw",
                    description: "",
                    safety_note: null,
                    categories_count: 0,
                    amount_window: 0,
                    categories: [],
                },
            ],
            unassigned_categories: [
                {
                    expense_category_uid: "cat-2",
                    nama: "Listrik",
                    keterangan: null,
                    is_recurring: true,
                    coa: null,
                    amount_window: 3000000,
                    cost_component: null,
                    catatan: null,
                },
                {
                    expense_category_uid: "cat-3",
                    nama: "Kemasan",
                    keterangan: null,
                    is_recurring: false,
                    coa: null,
                    amount_window: 1200000,
                    cost_component: null,
                    catatan: null,
                },
            ],
        };

        // Move cat-2 to monthly_overhead
        const afterAssign = applyOptimisticCostMappingMoves(board, [
            { expense_category_uid: "cat-2", cost_component: "monthly_overhead" },
        ]);

        // Original board remains untouched
        expect(board.unassigned_categories).toHaveLength(2);
        expect(board.summary.assigned_count).toBe(1);

        // New board updates layer counts, totals, and progress immediately
        expect(afterAssign.summary.assigned_count).toBe(2);
        expect(afterAssign.summary.unassigned_count).toBe(1);
        expect(afterAssign.summary.progress_percent).toBe(67);
        expect(afterAssign.summary.assigned_window_total).toBe(8000000);
        expect(afterAssign.summary.unassigned_window_total).toBe(1200000);
        expect(afterAssign.components[1].categories_count).toBe(1);
        expect(afterAssign.components[1].amount_window).toBe(3000000);

        // Move cat-1 back to unassigned (null)
        const afterUnassign = applyOptimisticCostMappingMoves(afterAssign, [
            { expense_category_uid: "cat-1", cost_component: null },
        ]);
        expect(afterUnassign.summary.assigned_count).toBe(1);
        expect(afterUnassign.summary.unassigned_count).toBe(2);
        expect(afterUnassign.summary.progress_percent).toBe(33);
        expect(afterUnassign.components[0].categories_count).toBe(0);
        expect(afterUnassign.components[0].amount_window).toBe(0);
    });
});
