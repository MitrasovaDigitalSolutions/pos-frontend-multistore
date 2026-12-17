import { describe, expect, it } from "vitest";
import type { Product } from "@/features/master/products/types";
import {
    calculateAdditionalCostNominal,
    calculateProductionSummary,
} from "../utils/production-calculator";

function makeProduct(overrides: Partial<Product>): Product {
    return {
        uid: "prod-1",
        nama: "Produk Test",
        merek: null,
        barcode: null,
        harga: 50000,
        harga_jual: 50000,
        stok: 100,
        status: "active",
        harga_beli: 0,
        harga_beli_avg: 0,
        margin: 0,
        is_raw_material: false,
        is_jasa: false,
        satuan: "pcs",
        ...overrides,
    };
}

describe("production-calculator (Keputusan 6.1–6.8)", () => {
    it("menghitung fixture MAROON TUA (100 bagus + 4 reject, HPP murni bahan baku terpisah dari biaya kas)", () => {
        const kain = makeProduct({
            uid: "kain-maroon",
            nama: "Kain Combed 24s Maroon Tua",
            is_raw_material: true,
            stok: 25.4,
            harga: 0,
            harga_jual: 0,
            harga_beli: 118000,
            harga_beli_avg: 118000,
            satuan: "kg",
        });

        const kaosM = makeProduct({
            uid: "kaos-m",
            nama: "Kaos Maroon — M",
            harga: 50000,
            harga_jual: 50000,
        });

        const summary = calculateProductionSummary({
            materials: [
                {
                    product_uid: "kain-maroon",
                    kuantitas: 27.48322033898305, // -> subtotal tepat Rp 3.243.020 @ Rp 118.000
                    harga_satuan: 118000,
                    keterangan: "Potong 1 batch penuh",
                },
            ],
            outputs: [
                {
                    product_uid: "kaos-m",
                    kuantitas: 100,
                    reject_kuantitas: 4,
                    hpp_satuan: null,
                    update_harga_jual: false,
                },
            ],
            additionalCosts: [
                {
                    expense_category_uid: "cat-sablon",
                    nama_biaya: "Sablon Vendor",
                    tipe_hitung: "per_unit",
                    tarif: 4500,
                    nominal: 0,
                },
                {
                    expense_category_uid: "cat-packing",
                    nama_biaya: "Upah Packing",
                    tipe_hitung: "total",
                    tarif: null,
                    nominal: 104000,
                },
            ],
            productsMap: {
                "kain-maroon": kain,
                "kaos-m": kaosM,
            },
        });

        // Total bahan baku = Rp 3.243.020; qty kotor = 104; HPP Bahan/pcs = 3.243.020 / 104 = Rp 31.183
        expect(summary.totalBiayaBahan).toBe(3243020);
        expect(summary.totalQtyGood).toBe(100);
        expect(summary.totalQtyReject).toBe(4);
        expect(summary.totalQtyKotor).toBe(104);

        // Pengeluaran langsung batch = (4.500 * 104) + 104.000 = 468.000 + 104.000 = Rp 572.000 (TERPISAH dari HPP)
        expect(summary.totalPengeluaranKasBatch).toBe(572000);

        // HPP produk murni bahan baku
        expect(summary.outputBreakdowns[0]?.recommendedHpp).toBe(31183);
        expect(summary.outputBreakdowns[0]?.effectiveHpp).toBe(31183);
        expect(summary.totalAlokasiHpp).toBe(3118300);
        expect(summary.totalRejectLoss).toBe(124732);
        expect(summary.outputBreakdowns[0]?.marginKotorBahan).toBe(50000 - 31183);

        // Balance check terhadap totalBiayaBahan (BUKAN bahan + pengeluaran kas)
        expect(summary.isBalanced).toBe(true);
        expect(summary.balanceDiff).toBe(12);
    });

    it("mengalokasikan HPP proporsional rasio harga jual saat multi-SKU berbeda harga jual", () => {
        const kain = makeProduct({
            uid: "mat-1",
            nama: "Kain",
            is_raw_material: true,
            stok: 50,
            harga_beli: 100000,
            harga_beli_avg: 100000,
        });
        const skuRegular = makeProduct({
            uid: "sku-s",
            nama: "Kaos S",
            harga: 50000,
            harga_jual: 50000,
        });
        const skuJumbo = makeProduct({
            uid: "sku-2xl",
            nama: "Kaos 2XL",
            harga: 75000,
            harga_jual: 75000,
        });

        const summary = calculateProductionSummary({
            materials: [{ product_uid: "mat-1", kuantitas: 10, harga_satuan: 100000 }], // Rp 1.000.000
            outputs: [
                { product_uid: "sku-s", kuantitas: 10, reject_kuantitas: 0, update_harga_jual: false },
                { product_uid: "sku-2xl", kuantitas: 10, reject_kuantitas: 0, update_harga_jual: false },
            ],
            additionalCosts: [],
            productsMap: { "mat-1": kain, "sku-s": skuRegular, "sku-2xl": skuJumbo },
        });

        // Weight S = 500k (40%), Weight 2XL = 750k (60%)
        // S allocated = 400k / 10 = Rp 40.000; 2XL allocated = 600k / 10 = Rp 60.000
        expect(summary.outputBreakdowns[0]?.recommendedHpp).toBe(40000);
        expect(summary.outputBreakdowns[1]?.recommendedHpp).toBe(60000);
        expect(summary.isBalanced).toBe(true);
    });

    it("menghitung kekurangan stok dan nilai sisa bahan baku secara akurat", () => {
        const kain = makeProduct({
            uid: "mat-kain",
            nama: "Kain",
            is_raw_material: true,
            stok: 20,
            harga_beli_avg: 100000,
        });
        const kaos = makeProduct({ uid: "sku-m", nama: "Kaos M", harga: 50000 });

        const insufficient = calculateProductionSummary({
            materials: [{ product_uid: "mat-kain", kuantitas: 25, harga_satuan: 100000 }],
            outputs: [{ product_uid: "sku-m", kuantitas: 10, reject_kuantitas: 0, update_harga_jual: false }],
            additionalCosts: [],
            productsMap: { "mat-kain": kain, "sku-m": kaos },
        });
        expect(insufficient.hasInsufficientStock).toBe(true);
        expect(insufficient.materialBreakdowns[0]?.isStokKurang).toBe(true);

        const sufficient = calculateProductionSummary({
            materials: [{ product_uid: "mat-kain", kuantitas: 16.5, harga_satuan: 100000 }],
            outputs: [{ product_uid: "sku-m", kuantitas: 10, reject_kuantitas: 0, update_harga_jual: false }],
            additionalCosts: [],
            productsMap: { "mat-kain": kain, "sku-m": kaos },
        });
        expect(sufficient.hasInsufficientStock).toBe(false);
        expect(sufficient.materialBreakdowns[0]?.sisaStok).toBe(3.5);
        expect(sufficient.materialBreakdowns[0]?.nilaiSisa).toBe(350000);
    });

    it("mendukung kalkulasi biaya per_unit vs total", () => {
        expect(
            calculateAdditionalCostNominal(
                { tipe_hitung: "per_unit", tarif: 4500, nominal: 0 },
                104,
            ),
        ).toBe(468000);
        expect(
            calculateAdditionalCostNominal(
                { tipe_hitung: "total", tarif: null, nominal: 125000 },
                104,
            ),
        ).toBe(125000);
    });
});
