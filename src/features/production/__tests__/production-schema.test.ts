import { describe, expect, it } from "vitest";
import { productionCreateSchema } from "../schemas/production-schema";

const baseValidPayload = {
    tanggal_mulai: "2026-12-17",
    status: "completed" as const,
    metode_alokasi: "sales_value" as const,
    materials: [
        {
            product_uid: "mat-1",
            kuantitas: 22,
            harga_satuan: 118000,
            keterangan: "Pakai 22 kg dari stok",
        },
    ],
    outputs: [
        {
            product_uid: "out-1",
            kuantitas: 92,
            reject_kuantitas: 4,
            hpp_satuan: null,
            update_harga_jual: false,
        },
    ],
    additional_costs: [],
};

describe("productionCreateSchema", () => {
    it("mengizinkan selesai tanpa biaya tambahan dan tanpa cash_account_uid", () => {
        const result = productionCreateSchema.safeParse(baseValidPayload);
        expect(result.success).toBe(true);
    });

    it("mewajibkan cash_account_uid saat status completed dan ada biaya batch > 0", () => {
        const result = productionCreateSchema.safeParse({
            ...baseValidPayload,
            cash_account_uid: null,
            additional_costs: [
                {
                    expense_category_uid: "cat-sablon",
                    nama_biaya: "Sablon",
                    tipe_hitung: "per_unit",
                    tarif: 4500,
                },
            ],
        });
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues.some((i) => i.path.includes("cash_account_uid"))).toBe(true);
        }
    });

    it("mengizinkan draft meski cash_account_uid belum dipilih walau ada biaya", () => {
        const result = productionCreateSchema.safeParse({
            ...baseValidPayload,
            status: "draft",
            cash_account_uid: null,
            additional_costs: [
                {
                    expense_category_uid: "cat-sablon",
                    tipe_hitung: "per_unit",
                    tarif: 4500,
                },
            ],
        });
        expect(result.success).toBe(true);
    });

    it("mengizinkan kuantitas bagus = 0 selama reject_kuantitas > 0", () => {
        const result = productionCreateSchema.safeParse({
            ...baseValidPayload,
            outputs: [{ product_uid: "out-1", kuantitas: 0, reject_kuantitas: 5 }],
        });
        expect(result.success).toBe(true);
    });

    it("menolak output jika bagus = 0 dan reject = 0", () => {
        const result = productionCreateSchema.safeParse({
            ...baseValidPayload,
            outputs: [{ product_uid: "out-1", kuantitas: 0, reject_kuantitas: 0 }],
        });
        expect(result.success).toBe(false);
    });

    it("menolak keterangan bahan lebih dari 255 karakter", () => {
        const result = productionCreateSchema.safeParse({
            ...baseValidPayload,
            materials: [
                {
                    product_uid: "mat-1",
                    kuantitas: 1,
                    keterangan: "a".repeat(256),
                },
            ],
        });
        expect(result.success).toBe(false);
    });
});
