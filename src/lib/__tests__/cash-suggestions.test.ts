import { describe, expect, it } from "vitest";
import {
    generateCheckoutSuggestions,
    generateDebtSuggestions,
} from "../cash-suggestions";

describe("cash-suggestions", () => {
    describe("generateCheckoutSuggestions", () => {
        it("returns default denominations for zero or negative totals", () => {
            expect(generateCheckoutSuggestions(0)).toEqual([10_000, 20_000, 50_000, 100_000]);
            expect(generateCheckoutSuggestions(-5000)).toEqual([10_000, 20_000, 50_000, 100_000]);
        });

        it("returns strictly greater, sorted, deduplicated suggestions across all tiers", () => {
            const small = generateCheckoutSuggestions(43_200);
            expect(small).toEqual([43_500, 44_000, 45_000, 50_000, 100_000]);

            const medium = generateCheckoutSuggestions(82_500);
            expect(medium).toEqual([83_000, 84_000, 85_000, 90_000, 100_000]);

            const large = generateCheckoutSuggestions(167_000);
            expect(large).toEqual([170_000, 180_000, 200_000]);

            for (const total of [50_000, 100_000, 250_000]) {
                const list = generateCheckoutSuggestions(total);
                expect(list.every((v) => v > total)).toBe(true);
                expect([...list].sort((a, b) => a - b)).toEqual(list);
                expect(new Set(list).size).toBe(list.length);
            }
        });
    });

    describe("generateDebtSuggestions", () => {
        it("returns default denominations for zero or negative debt", () => {
            expect(generateDebtSuggestions(0)).toEqual([10_000, 20_000, 50_000, 100_000]);
            expect(generateDebtSuggestions(-100)).toEqual([10_000, 20_000, 50_000, 100_000]);
        });

        it("includes nice cicilan fractions and overpay values without exact total", () => {
            const tiny = generateDebtSuggestions(8_000);
            expect(tiny).not.toContain(8_000);
            expect(tiny.every((v) => v > 0)).toBe(true);

            const small = generateDebtSuggestions(30_000);
            // roundToNice(15_000) rounds 1.5 * 10_000 -> 20_000
            expect(small).toContain(20_000);
            expect(small).not.toContain(30_000);

            const medium = generateDebtSuggestions(75_000);
            expect(medium.some((v) => v < 75_000)).toBe(true);
            expect(medium.some((v) => v > 75_000)).toBe(true);
            expect(medium).not.toContain(75_000);

            const large = generateDebtSuggestions(3_999_000);
            expect(large).toEqual([1_000_000, 2_000_000, 4_000_000]);
        });
    });
});
