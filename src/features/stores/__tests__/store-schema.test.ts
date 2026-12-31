import { describe, expect, it } from "vitest";
import { storeSchema } from "../schemas/store-schema";

describe("storeSchema", () => {
    it("accepts valid store and applies default boolean values", () => {
        const parsed = storeSchema.parse({ nama: "Cabang Selatan" });
        expect(parsed.is_active).toBe(true);
        // Note: `is_central` uses `.default(false).optional()` so omitted input stays `undefined`.
        expect(parsed.is_central).toBeUndefined();
    });

    it("preprocesses string and numeric boolean flags accurately", () => {
        expect(storeSchema.parse({ nama: "A", is_active: "false", is_central: "true" })).toMatchObject({
            is_active: false,
            is_central: true,
        });
        expect(storeSchema.parse({ nama: "B", is_active: 0, is_central: 1 })).toMatchObject({
            is_active: false,
            is_central: true,
        });
        expect(storeSchema.parse({ nama: "C", is_active: true, is_central: false })).toMatchObject({
            is_active: true,
            is_central: false,
        });
    });

    it("rejects empty store name", () => {
        expect(storeSchema.safeParse({ nama: "" }).success).toBe(false);
    });
});
