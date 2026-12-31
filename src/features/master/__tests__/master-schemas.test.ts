import { describe, expect, it } from "vitest";
import { categorySchema } from "../categories/schemas/category-schema";
import { brandSchema } from "../brands/schemas/brand-schema";
import { UNIT_TYPES, unitSchema } from "../units/schemas/unit-schema";
import { supplierSchema } from "../suppliers/schemas/supplier-schema";
import { adjustPointsSchema, memberSchema } from "../members/schemas/member-schema";
import {
    supplierSalesItemSchema,
    supplierSalesSchema,
} from "../../supplier-sales/schemas/supplier-sales-schema";

describe("Wave 3 master schemas validation", () => {
    it("validates categorySchema & brandSchema and transforms empty deskripsi to null", () => {
        expect(categorySchema.safeParse({ nama: "" }).success).toBe(false);
        const cat = categorySchema.parse({ nama: "Minuman", deskripsi: "" });
        expect(cat.deskripsi).toBeNull();

        expect(brandSchema.safeParse({ nama: "" }).success).toBe(false);
        const brand = brandSchema.parse({ nama: "Aqua", deskripsi: "" });
        expect(brand.deskripsi).toBeNull();
    });

    it("validates unitSchema including all 6 UNIT_TYPES, default tipe, and max lengths", () => {
        expect(UNIT_TYPES).toHaveLength(6);
        for (const t of UNIT_TYPES) {
            expect(
                unitSchema.safeParse({ nama: `Satuan ${t.value}`, simbol: "u", tipe: t.value }).success
            ).toBe(true);
        }

        expect(unitSchema.safeParse({ nama: "", simbol: "pcs" }).success).toBe(false);
        expect(unitSchema.safeParse({ nama: "Pcs", simbol: "" }).success).toBe(false);
        expect(unitSchema.safeParse({ nama: "a".repeat(101), simbol: "pcs" }).success).toBe(false);
        expect(unitSchema.safeParse({ nama: "Pcs", simbol: "x".repeat(31) }).success).toBe(false);

        const parsed = unitSchema.parse({ nama: "Pieces", simbol: "pcs", deskripsi: "" });
        expect(parsed.tipe).toBe("kuantitas");
        expect(parsed.deskripsi).toBeNull();
    });

    it("validates supplierSchema and transforms optional empty strings to null", () => {
        expect(supplierSchema.safeParse({ nama: "" }).success).toBe(false);
        expect(supplierSchema.safeParse({ nama: "PT Maju", email: "not-an-email" }).success).toBe(false);

        const valid = supplierSchema.parse({
            nama: "PT Maju",
            email: "sales@maju.id",
            nomor_telepon: "",
            alamat: "",
        });
        expect(valid.email).toBe("sales@maju.id");
        expect(valid.nomor_telepon).toBeNull();
        expect(valid.alamat).toBeNull();
    });

    it("validates supplierSalesSchema and supplierSalesItemSchema", () => {
        expect(supplierSalesSchema.safeParse({ supplier_uid: "", nama: "Andi" }).success).toBe(false);
        expect(supplierSalesSchema.safeParse({ supplier_uid: "sup-1", nama: "" }).success).toBe(false);

        const sale = supplierSalesSchema.parse({
            supplier_uid: "sup-1",
            nama: "Andi",
            keterangan: "",
        });
        expect(sale.keterangan).toBeNull();
        expect(sale.status).toBe("active");

        const item = supplierSalesItemSchema.parse({
            product_uid: "prod-1",
            harga_estimasi: "12500",
        });
        expect(item.harga_estimasi).toBe(12500);
        expect(
            supplierSalesItemSchema.safeParse({ product_uid: "prod-1", harga_estimasi: -1 }).success
        ).toBe(false);
    });

    it("validates memberSchema with numeric coercion for poin (Regression W3-B1)", () => {
        const parsed = memberSchema.parse({
            nama: "Rina",
            email: "",
            nomor_telepon: "08123",
            jenis_kelamin: "",
            poin: "25",
        });
        expect(parsed.poin).toBe(25);
        expect(parsed.email).toBeNull();
        expect(parsed.jenis_kelamin).toBeNull();

        expect(memberSchema.safeParse({ nama: "Rina", poin: -5 }).success).toBe(false);
        expect(memberSchema.safeParse({ nama: "Rina", email: "bad" }).success).toBe(false);
        expect(memberSchema.safeParse({ nama: "Rina", jenis_kelamin: "L" }).success).toBe(true);
        expect(memberSchema.safeParse({ nama: "Rina", jenis_kelamin: "P" }).success).toBe(true);
    });

    it("validates adjustPointsSchema coercing numeric strings and rejecting invalid inputs", () => {
        const valid = adjustPointsSchema.parse({
            type: "add",
            points: "50",
            note: "  Bonus promo  ",
        });
        expect(valid.points).toBe(50);
        expect(valid.note).toBe("Bonus promo");

        expect(adjustPointsSchema.safeParse({ type: "add", points: "0", note: "OK" }).success).toBe(false);
        expect(adjustPointsSchema.safeParse({ type: "subtract", points: "-10", note: "OK" }).success).toBe(false);
        expect(adjustPointsSchema.safeParse({ type: "add", points: "10", note: "   " }).success).toBe(false);
    });
});
