import { describe, expect, it } from "vitest";
import type { CartItem } from "../types";
import { calculateItemSubtotal, getItemWholesaleBreakdown } from "../utils/cart-utils";

function makeItem(overrides: Partial<CartItem> = {}): CartItem {
    return {
        product_uid: "prod-1",
        name: "Air Mineral Dus",
        price: 50000,
        qty: 1,
        stock: 100,
        barcode: "POS-GRS-01",
        is_jasa: false,
        is_grosir: false,
        harga_grosir: null,
        min_qty_grosir: null,
        ...overrides,
    };
}

describe("cart-utils (wholesale & subtotal)", () => {
    it("keeps regular pricing when is_grosir is false or wholesale metadata missing", () => {
        const cases: CartItem[] = [
            makeItem({ qty: 10, is_grosir: false, harga_grosir: 40000, min_qty_grosir: 5 }),
            makeItem({ qty: 10, is_grosir: true, harga_grosir: null, min_qty_grosir: 5 }),
            makeItem({ qty: 10, is_grosir: true, harga_grosir: 0, min_qty_grosir: 5 }),
            makeItem({ qty: 10, is_grosir: true, harga_grosir: 40000, min_qty_grosir: 0 }),
        ];

        for (const item of cases) {
            const breakdown = getItemWholesaleBreakdown(item);
            expect(breakdown.isWholesaleActive).toBe(false);
            expect(breakdown.wholesaleQty).toBe(0);
            expect(breakdown.normalQty).toBe(10);
            expect(breakdown.totalSavings).toBe(0);
            expect(breakdown.breakdownText).toBeNull();
            expect(calculateItemSubtotal(item)).toBe(500000);
        }
    });

    it("does not activate wholesale when qty is below min_qty_grosir", () => {
        const item = makeItem({ qty: 4, is_grosir: true, harga_grosir: 42000, min_qty_grosir: 5 });
        const breakdown = getItemWholesaleBreakdown(item);
        expect(breakdown.isWholesaleActive).toBe(false);
        expect(calculateItemSubtotal(item)).toBe(200000);
    });

    it("applies exact wholesale package pricing with zero normal remainder", () => {
        const item = makeItem({ qty: 10, is_grosir: true, harga_grosir: 42000, min_qty_grosir: 5 });
        const breakdown = getItemWholesaleBreakdown(item);
        expect(breakdown.isWholesaleActive).toBe(true);
        expect(breakdown.wholesaleQty).toBe(10);
        expect(breakdown.normalQty).toBe(0);
        expect(breakdown.wholesaleSubtotal).toBe(420000);
        expect(breakdown.normalSubtotal).toBe(0);
        expect(breakdown.totalSavings).toBe(80000);
        expect(breakdown.breakdownText).toContain("Grosir: 10 Pcs");
        expect(breakdown.breakdownText).not.toContain("+ Normal:");
        expect(calculateItemSubtotal(item)).toBe(420000);
    });

    it("splits mixed wholesale package plus normal remainder accurately", () => {
        const item = makeItem({ qty: 7, is_grosir: true, harga_grosir: 42000, min_qty_grosir: 5 });
        const breakdown = getItemWholesaleBreakdown(item);
        expect(breakdown.isWholesaleActive).toBe(true);
        expect(breakdown.wholesaleQty).toBe(5);
        expect(breakdown.normalQty).toBe(2);
        expect(breakdown.wholesaleSubtotal).toBe(210000);
        expect(breakdown.normalSubtotal).toBe(100000);
        expect(breakdown.totalSavings).toBe(40000);
        expect(breakdown.breakdownText).toContain("+ Normal: 2 Pcs");
        expect(calculateItemSubtotal(item)).toBe(310000);
    });

    it("clamps totalSavings to 0 if wholesale price exceeds normal price", () => {
        const item = makeItem({ qty: 5, is_grosir: true, harga_grosir: 55000, min_qty_grosir: 5 });
        const breakdown = getItemWholesaleBreakdown(item);
        expect(breakdown.isWholesaleActive).toBe(true);
        expect(breakdown.totalSavings).toBe(0);
        expect(calculateItemSubtotal(item)).toBe(275000);
    });
});
