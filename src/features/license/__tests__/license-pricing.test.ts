import { describe, expect, it } from "vitest";
import type { ProrateItem } from "../types";
import {
    buildProrateAddonsPayload,
    calculateAddonProratePrice,
    createProrateLookupMap,
    getAddonActiveDays,
} from "../utils/license-pricing";

function makeProrate(overrides: Partial<ProrateItem> = {}): ProrateItem {
    return {
        addon_id: "addon-1",
        code: "accounting",
        name: "Akuntansi",
        type: "addon",
        billing_basis: "daily",
        is_prorated: true,
        with_renewal: false,
        period_months: 1,
        period_full_price: 90000,
        daily_rate: 3000,
        prorated_days: 15,
        prorated_amount: 45000,
        renewal_amount: 90000,
        raw_amount: 45000,
        price: 45000,
        subtotal: 45000,
        formatted_price: "Rp 45.000",
        max_days_available: 30,
        selected_days: 15,
        slider_ticks: [10, 20, 30],
        ...overrides,
    };
}

describe("license-pricing", () => {
    it("handles fallback and non-prorated items", () => {
        expect(calculateAddonProratePrice(null, 15, 75000)).toBe(75000);
        expect(
            calculateAddonProratePrice(makeProrate({ is_prorated: false, price: 120000 }), 10, 75000)
        ).toBe(120000);
        expect(
            calculateAddonProratePrice(
                makeProrate({ is_prorated: false, price: undefined }),
                10,
                75000
            )
        ).toBe(75000);
    });

    it("handles Case 1 (pure renewal), Case 2 (exact match), Case 3 (renewal + gap), and Case 4 (pure prorata)", () => {
        // Case 1: with_renewal & prorated_amount === 0
        expect(
            calculateAddonProratePrice(
                makeProrate({ with_renewal: true, prorated_amount: 0, renewal_amount: 100000 }),
                25,
                50000
            )
        ).toBe(100000);

        // Case 2: exact match with backend prorated_days
        expect(
            calculateAddonProratePrice(makeProrate({ prorated_days: 15, price: 47500 }), 15, 50000)
        ).toBe(47500);

        // Case 3: with_renewal + gap days
        expect(
            calculateAddonProratePrice(
                makeProrate({
                    with_renewal: true,
                    period_months: 1,
                    renewal_amount: 90000,
                    daily_rate: 3000,
                    prorated_days: 40,
                    prorated_amount: 30000,
                }),
                45
            )
        ).toBe(90000 + 15 * 3000);

        // Case 3: days <= renewalCycleDays -> gapDays clamped to 0
        expect(
            calculateAddonProratePrice(
                makeProrate({
                    with_renewal: true,
                    period_months: 1,
                    renewal_amount: 90000,
                    daily_rate: 3000,
                    prorated_days: 40,
                }),
                20
            )
        ).toBe(90000);

        // Case 4: pure prorata with daily_rate, fallback to prorated_amount/prorated_days, fallback to period_full_price/30, and 0
        expect(
            calculateAddonProratePrice(makeProrate({ daily_rate: 2500, prorated_days: 15 }), 10)
        ).toBe(25000);
        expect(
            calculateAddonProratePrice(
                makeProrate({ daily_rate: 0, prorated_amount: 60000, prorated_days: 20 }),
                10
            )
        ).toBe(30000);
        expect(
            calculateAddonProratePrice(
                makeProrate({
                    daily_rate: 0,
                    prorated_amount: 0,
                    period_full_price: 90000,
                    prorated_days: 15,
                }),
                10
            )
        ).toBe(30000);
        expect(
            calculateAddonProratePrice(
                makeProrate({
                    daily_rate: 0,
                    prorated_amount: 0,
                    period_full_price: 0,
                    prorated_days: 15,
                }),
                10
            )
        ).toBe(0);
    });

    it("resolves active duration days cleanly", () => {
        expect(getAddonActiveDays(makeProrate(), 22, 10)).toBe(22);
        expect(getAddonActiveDays(null, null, 14)).toBe(14);
        expect(getAddonActiveDays(makeProrate({ slider_ticks: [7, 14, 45] }), null, 10)).toBe(45);
        expect(
            getAddonActiveDays(
                makeProrate({ slider_ticks: [], max_days_available: 60 }),
                undefined,
                10
            )
        ).toBe(60);
        expect(
            getAddonActiveDays(
                makeProrate({
                    slider_ticks: [],
                    max_days_available: 0,
                    prorated_days: 18,
                }),
                0,
                10
            )
        ).toBe(18);
    });

    it("normalizes, filters, uppercases, and sorts prorate addon payload deterministically", () => {
        const result = buildProrateAddonsPayload([
            "reports",
            { code: "accounting", custom_days: 20 },
            { id: "assets", custom_days: 0 },
            { id: "", code: "" },
            { id: "debts", custom_days: 15 },
        ]);

        expect(result).toEqual([
            { id: "ACCOUNTING", custom_days: 20 },
            { id: "ASSETS" },
            { id: "DEBTS", custom_days: 15 },
            { id: "REPORTS" },
        ]);
    });

    it("creates O(1) multi-case lookup map by code and addon_id", () => {
        expect(createProrateLookupMap(undefined).size).toBe(0);
        const item = makeProrate({ code: "MultiStore", addon_id: "Id-99" });
        const map = createProrateLookupMap([item]);

        expect(map.get("MultiStore")).toBe(item);
        expect(map.get("multistore")).toBe(item);
        expect(map.get("MULTISTORE")).toBe(item);
        expect(map.get("Id-99")).toBe(item);
        expect(map.get("id-99")).toBe(item);
        expect(map.get("ID-99")).toBe(item);
        expect(map.get("missing")).toBeUndefined();
    });
});
