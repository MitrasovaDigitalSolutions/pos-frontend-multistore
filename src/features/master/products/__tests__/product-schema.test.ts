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
});
