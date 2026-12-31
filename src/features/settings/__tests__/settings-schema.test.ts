import { describe, expect, it } from "vitest";
import { storeSettingsSchema } from "../schemas/settings-schema";

describe("storeSettingsSchema", () => {
    it("accepts valid settings and defaults all branch policies to 'false'", () => {
        const parsed = storeSettingsSchema.parse({
            app_name: "Toko Utama",
            app_address: "Jl. Merdeka 10",
            tax_rate_ppn: 11,
            point_rate: 1000,
        });

        expect(parsed.branch_can_create_product).toBe("false");
        expect(parsed.branch_can_edit_product_price).toBe("false");
        expect(parsed.branch_can_edit_master_data).toBe("false");
        expect(parsed.branch_can_manual_stock_adjustment).toBe("false");
        expect(parsed.branch_can_stock_opname).toBe("false");
        expect(parsed.branch_can_direct_purchase).toBe("false");
        expect(parsed.branch_can_transfer_to_other_branch).toBe("false");
        expect(parsed.branch_can_apply_manual_discount).toBe("false");
        expect(parsed.hpp_adjustment_method).toBe("latest");
        expect(parsed.consignment_commission_mode).toBe("cut_revenue");
    });

    it("enforces tax_rate_ppn (0..100), point_rate (>=1), and string length boundaries", () => {
        const base = { app_name: "Toko", app_address: "Jl. A", tax_rate_ppn: 0, point_rate: 1 };
        expect(storeSettingsSchema.safeParse(base).success).toBe(true);
        expect(storeSettingsSchema.safeParse({ ...base, tax_rate_ppn: 100 }).success).toBe(true);
        expect(storeSettingsSchema.safeParse({ ...base, tax_rate_ppn: -1 }).success).toBe(false);
        expect(storeSettingsSchema.safeParse({ ...base, tax_rate_ppn: 101 }).success).toBe(false);
        expect(storeSettingsSchema.safeParse({ ...base, point_rate: 0 }).success).toBe(false);
        expect(storeSettingsSchema.safeParse({ ...base, app_name: "A".repeat(256) }).success).toBe(false);
        expect(storeSettingsSchema.safeParse({ ...base, app_address: "" }).success).toBe(false);
        expect(storeSettingsSchema.safeParse({ ...base, app_address: "A".repeat(501) }).success).toBe(false);
    });

    it("validates hpp_adjustment_method and consignment_commission_mode enums", () => {
        const base = { app_name: "Toko", app_address: "Jl. A", tax_rate_ppn: 0, point_rate: 1000 };
        expect(
            storeSettingsSchema.safeParse({ ...base, hpp_adjustment_method: "average" }).success
        ).toBe(true);
        expect(
            storeSettingsSchema.safeParse({ ...base, hpp_adjustment_method: "fifo" }).success
        ).toBe(false);
        expect(
            storeSettingsSchema.safeParse({ ...base, consignment_commission_mode: "markup_price" }).success
        ).toBe(true);
        expect(
            storeSettingsSchema.safeParse({ ...base, consignment_commission_mode: "invalid" }).success
        ).toBe(false);
    });
});
