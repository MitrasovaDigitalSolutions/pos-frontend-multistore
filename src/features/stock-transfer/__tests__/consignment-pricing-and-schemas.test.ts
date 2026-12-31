import { describe, expect, it } from "vitest";
import { calculateConsignmentPricing } from "../hooks/use-consignment-commission-mode";
import { transferItemSchema, transferSchema } from "../schemas/transfer-schema";
import { requestTransferSchema } from "@/features/request-transfer/schemas/request-transfer-schema";

describe("Wave 4 — Consignment Pricing & Transfer Schemas", () => {
    describe("calculateConsignmentPricing", () => {
        it("calculates cut_revenue with percentage commission", () => {
            const res = calculateConsignmentPricing({
                modalPusat: 30000,
                hargaDasarPusat: 50000,
                tipeKomisi: "percentage",
                nilaiKomisi: 20,
                mode: "cut_revenue",
                kuantitas: 10,
            });
            expect(res.nominalKomisiPerUnit).toBe(10000);
            expect(res.hargaJualCabang).toBe(50000);
            expect(res.hargaBeliCabang).toBe(40000);
            expect(res.labaCabangPerUnit).toBe(10000);
            expect(res.labaPusatPerUnit).toBe(10000);
            expect(res.totalWajibSetor).toBe(400000);
            expect(res.totalOmzetRetail).toBe(500000);
            expect(res.totalLabaCabang).toBe(100000);
            expect(res.marginCabangPercent).toBe(20);
        });

        it("calculates cut_revenue with fixed commission", () => {
            const res = calculateConsignmentPricing({
                modalPusat: 30000,
                hargaDasarPusat: 50000,
                tipeKomisi: "fixed",
                nilaiKomisi: 8000,
                mode: "cut_revenue",
                kuantitas: 5,
            });
            expect(res.nominalKomisiPerUnit).toBe(8000);
            expect(res.hargaJualCabang).toBe(50000);
            expect(res.hargaBeliCabang).toBe(42000);
            expect(res.totalWajibSetor).toBe(210000);
            expect(res.totalLabaCabang).toBe(40000);
        });

        it("calculates markup_price with percentage and fixed commission", () => {
            const pct = calculateConsignmentPricing({
                modalPusat: 30000,
                hargaDasarPusat: 50000,
                tipeKomisi: "percentage",
                nilaiKomisi: 20,
                mode: "markup_price",
                kuantitas: 2,
            });
            expect(pct.hargaJualCabang).toBe(60000);
            expect(pct.hargaBeliCabang).toBe(50000);
            expect(pct.totalWajibSetor).toBe(100000);
            expect(pct.totalOmzetRetail).toBe(120000);
            expect(pct.totalLabaCabang).toBe(20000);

            const fixed = calculateConsignmentPricing({
                modalPusat: 30000,
                hargaDasarPusat: 50000,
                tipeKomisi: "fixed",
                nilaiKomisi: 5000,
                mode: "markup_price",
                kuantitas: 4,
            });
            expect(fixed.hargaJualCabang).toBe(55000);
            expect(fixed.hargaBeliCabang).toBe(50000);
            expect(fixed.totalLabaCabang).toBe(20000);
        });

        it("handles zero commission and clamps boundary/negative values", () => {
            const zero = calculateConsignmentPricing({
                modalPusat: 30000,
                hargaDasarPusat: 50000,
                tipeKomisi: "percentage",
                nilaiKomisi: 0,
                mode: "cut_revenue",
                kuantitas: 3,
            });
            expect(zero.hargaJualCabang).toBe(50000);
            expect(zero.hargaBeliCabang).toBe(50000);
            expect(zero.labaCabangPerUnit).toBe(0);

            const clamped = calculateConsignmentPricing({
                modalPusat: -100,
                hargaDasarPusat: 10000,
                tipeKomisi: "fixed",
                nilaiKomisi: 25000,
                mode: "cut_revenue",
                kuantitas: 0.5,
            });
            expect(clamped.hargaBeliCabang).toBe(0);
            expect(clamped.totalOmzetRetail).toBe(5000);
            expect(clamped.totalWajibSetor).toBe(0);
        });
    });

    describe("transferSchema & W4-B8 percentage commission cap", () => {
        it("rejects percentage commission > 100% and qty <= 0", () => {
            const overPct = transferItemSchema.safeParse({
                product_uid: "p-1",
                kuantitas: 2,
                tipe_komisi: "percentage",
                nilai_komisi: 150,
            });
            expect(overPct.success).toBe(false);
            if (!overPct.success) {
                expect(overPct.error.issues[0]?.message).toContain("100%");
            }

            const fixedLarge = transferItemSchema.safeParse({
                product_uid: "p-1",
                kuantitas: 2,
                tipe_komisi: "fixed",
                nilai_komisi: 5000,
            });
            expect(fixedLarge.success).toBe(true);

            const zeroQty = transferSchema.safeParse({
                store_uid_destination: "store-2",
                tipe_transfer: "reguler",
                items: [{ product_uid: "p-1", kuantitas: 0 }],
            });
            expect(zeroQty.success).toBe(false);
        });
    });

    describe("requestTransferSchema & W4-B7 non-zero item refinement", () => {
        it("rejects all-zero item quantities and accepts mixed zero + positive", () => {
            const allZero = requestTransferSchema.safeParse({
                request_to: "store-1",
                supplier_uid: "null",
                items: [
                    { product_uid: "p-1", kuantitas: 0 },
                    { product_uid: "p-2", kuantitas: 0 },
                ],
            });
            expect(allZero.success).toBe(false);

            const mixed = requestTransferSchema.parse({
                request_to: "store-1",
                supplier_uid: "null",
                catatan: "",
                items: [
                    { product_uid: "p-1", kuantitas: 0 },
                    { product_uid: "p-2", kuantitas: "4" },
                ],
            });
            expect(mixed.supplier_uid).toBeNull();
            expect(mixed.catatan).toBeNull();
            expect(mixed.items[1]?.kuantitas).toBe(4);
        });
    });
});
