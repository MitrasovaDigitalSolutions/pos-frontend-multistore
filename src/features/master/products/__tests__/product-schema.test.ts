import { describe, expect, it } from "vitest";
import { productSchema } from "../schemas/product-schema";

describe("productSchema (Validasi Harga Jual Wajib)", () => {
    it("menolak barang jadi (finished_good) bila harga jual 0 atau kosong", () => {
        const result = productSchema.safeParse({
            nama: "Kaos Maroon M",
            product_type: "finished_good",
            is_raw_material: false,
            is_jasa: false,
            harga: 0,
        });
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues.some((i) => i.path.includes("harga"))).toBe(true);
        }
    });

    it("menolak produk jasa bila tarif harga 0", () => {
        const result = productSchema.safeParse({
            nama: "Jasa Jahit",
            product_type: "jasa",
            is_raw_material: false,
            is_jasa: true,
            harga: 0,
        });
        expect(result.success).toBe(false);
    });

    it("menerima barang jadi dengan harga jual > 0", () => {
        const result = productSchema.safeParse({
            nama: "Kaos Maroon M",
            product_type: "finished_good",
            is_raw_material: false,
            is_jasa: false,
            harga: 50000,
        });
        expect(result.success).toBe(true);
    });

    it("tetap mengizinkan bahan baku (raw_material) memiliki harga jual 0", () => {
        const result = productSchema.safeParse({
            nama: "Kain Combed 24s Maroon",
            product_type: "raw_material",
            is_raw_material: true,
            is_jasa: false,
            harga: 0,
            harga_beli: 118000,
        });
        expect(result.success).toBe(true);
    });

    it("menolak nama kosong, stok negatif, dan harga beli negatif", () => {
        expect(
            productSchema.safeParse({
                nama: "",
                harga: 10000,
            }).success
        ).toBe(false);

        expect(
            productSchema.safeParse({
                nama: "Barang A",
                harga: 10000,
                stok: -1,
            }).success
        ).toBe(false);

        expect(
            productSchema.safeParse({
                nama: "Barang A",
                harga: 10000,
                harga_beli: -500,
            }).success
        ).toBe(false);
    });

    it("memvalidasi grosir ketika is_grosir aktif (Regression W3-B5)", () => {
        const invalidMinQty = productSchema.safeParse({
            nama: "Air Mineral Dus",
            product_type: "finished_good",
            harga: 50000,
            is_grosir: true,
            min_qty_grosir: 1,
            harga_grosir: 42000,
        });
        expect(invalidMinQty.success).toBe(false);
        if (!invalidMinQty.success) {
            expect(invalidMinQty.error.issues.some((i) => i.path.includes("min_qty_grosir"))).toBe(true);
        }

        const invalidWholesalePrice = productSchema.safeParse({
            nama: "Air Mineral Dus",
            product_type: "finished_good",
            harga: 50000,
            is_grosir: true,
            min_qty_grosir: 5,
            harga_grosir: 0,
        });
        expect(invalidWholesalePrice.success).toBe(false);
        if (!invalidWholesalePrice.success) {
            expect(invalidWholesalePrice.error.issues.some((i) => i.path.includes("harga_grosir"))).toBe(true);
        }

        const validWholesale = productSchema.safeParse({
            nama: "Air Mineral Dus",
            product_type: "finished_good",
            harga: 50000,
            is_grosir: true,
            min_qty_grosir: 5,
            harga_grosir: 42000,
        });
        expect(validWholesale.success).toBe(true);
    });

    it("mengabaikan validasi grosir untuk jasa dan bahan baku", () => {
        expect(
            productSchema.safeParse({
                nama: "Jasa Bungkus Kado",
                product_type: "jasa",
                is_jasa: true,
                harga: 15000,
                is_grosir: true,
                min_qty_grosir: 0,
                harga_grosir: 0,
            }).success
        ).toBe(true);

        expect(
            productSchema.safeParse({
                nama: "Kain Raw",
                product_type: "raw_material",
                is_raw_material: true,
                harga: 0,
                is_grosir: true,
                min_qty_grosir: 0,
                harga_grosir: 0,
            }).success
        ).toBe(true);
    });
});
