import { describe, expect, it } from "vitest";
import {
    applyFinalPriceSchema,
    calculationParamsSchema,
} from "../schemas/pricing-schema";

describe("pricing-schema", () => {
    it("validates applyFinalPriceSchema boundaries", () => {
        expect(
            applyFinalPriceSchema.safeParse({
                final_selling_price: 52000,
                catatan: "Keputusan manajemen promo Q1",
            }).success,
        ).toBe(true);

        expect(
            applyFinalPriceSchema.safeParse({
                final_selling_price: 0,
            }).success,
        ).toBe(false);

        expect(
            applyFinalPriceSchema.safeParse({
                final_selling_price: 50000,
                catatan: "x".repeat(256),
            }).success,
        ).toBe(false);
    });

    it("validates calculationParamsSchema rules", () => {
        expect(
            calculationParamsSchema.safeParse({
                margin_mode: "preserve_net_margin",
                target_margin_percent: 25,
                rounding_step: 500,
                min_change_threshold: 1000,
                lookback_days: 90,
            }).success,
        ).toBe(true);

        expect(
            calculationParamsSchema.safeParse({
                margin_mode: "apply_master_margin",
                target_margin_percent: null,
                rounding_step: 1000,
                min_change_threshold: 0,
                lookback_days: 3, // < 7
            }).success,
        ).toBe(false);

        expect(
            calculationParamsSchema.safeParse({
                margin_mode: "preserve_net_margin",
                target_margin_percent: 1200, // > 1000
                rounding_step: 500,
                min_change_threshold: 1000,
                lookback_days: 30,
            }).success,
        ).toBe(false);
    });
});
