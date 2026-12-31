import { describe, expect, it } from "vitest";
import { formatDosisKalkulasi } from "../utils/pharmacy-calc";
import { batchFormSchema } from "../schemas/batch-schema";
import {
    compoundedItemFormSchema,
    templateFormSchema,
} from "../schemas/compounded-item-schema";
import { unitConversionSchema } from "../schemas/unit-schema";
import { prescriptionFormSchema } from "../schemas/prescription-schema";
import { buildReceipt58, escapeHtml } from "@/utils/ReceiptFormatter58";
import type { NormalizedReceiptData } from "@/features/printer/types/receipt.types";

describe("Wave 7 — Pharmacy Calc, Schemas & Receipt XSS Escape", () => {
    it("W7-PHR-01: formatDosisKalkulasi handles decimals, trimming, zero, negative, NaN & Infinity", () => {
        expect(formatDosisKalkulasi(5, 10, "tab")).toBe("0.5 tab/kemasan");
        expect(formatDosisKalkulasi(10, 10, "tab")).toBe("1 tab/kemasan");
        expect(formatDosisKalkulasi(1, 3, "kapsul")).toBe("0.33 kapsul/kemasan");
        expect(formatDosisKalkulasi(0, 10, "tab")).toBe("0 tab/kemasan");
        expect(formatDosisKalkulasi(-5, 10, "tab")).toBe("0 tab/kemasan");
        expect(formatDosisKalkulasi(5, 0)).toBe("5 satuan/kemasan");
        expect(formatDosisKalkulasi(Number.NaN, Number.NaN, "tab")).toBe("0 tab/kemasan");
        expect(formatDosisKalkulasi(Number.POSITIVE_INFINITY, 10, "tab")).toBe("0 tab/kemasan");
    });

    it("W7-B6: pharmacy schemas trim whitespace, reject invalid dates/Infinity/duplicates & preserve 0 vs null", () => {
        expect(
            batchFormSchema.safeParse({
                batch_number: "   ",
                expired_date: "2027-01-01",
                stock: 10,
            }).success,
        ).toBe(false);
        expect(
            batchFormSchema.safeParse({
                batch_number: "B-001",
                expired_date: "31-12-2027",
                stock: 10,
            }).success,
        ).toBe(false);
        expect(
            batchFormSchema.safeParse({
                batch_number: "  B-001  ",
                expired_date: "2027-12-31",
                stock: 10,
            }).data?.batch_number,
        ).toBe("B-001");

        expect(
            unitConversionSchema.parse({ unit_name: " Strip ", multiplier: 10, selling_price: "" })
                .selling_price,
        ).toBeNull();
        expect(
            unitConversionSchema.parse({ unit_name: "Strip", multiplier: 10, selling_price: 0 })
                .selling_price,
        ).toBe(0);
        expect(
            unitConversionSchema.parse({ unit_name: "Strip", multiplier: 10, selling_price: undefined })
                .selling_price,
        ).toBeNull();

        expect(
            prescriptionFormSchema.parse({ patient_age: "", doctor_name: "  Dr. Budi  " }),
        ).toMatchObject({ patient_age: null, doctor_name: "Dr. Budi" });

        const dupIngredient = {
            product_uid: "med-1",
            nama_produk: "Paracetamol 500mg",
            kuantitas: 1,
            harga_satuan: 500,
            subtotal: 500,
        };
        expect(
            compoundedItemFormSchema.safeParse({
                nama_racikan: "Puyer Batuk",
                jenis_racikan: "puyer",
                jumlah_kemasan: 10,
                aturan_pakai: "3x1 bungkus",
                tuslah_fee: 2000,
                embalase_fee: 1000,
                ingredients: [dupIngredient, dupIngredient],
            }).success,
        ).toBe(false);

        expect(
            templateFormSchema.safeParse({
                nama_racikan: "   ",
                jenis_racikan: "puyer",
                ingredients: [{ product_uid: "med-1", nama_produk: "Paracetamol", kuantitas: 0.5 }],
            }).success,
        ).toBe(false);
    });

    it("W7-B1: ReceiptFormatter58 escapes HTML/XSS payloads in pharmacy & general fields", () => {
        expect(escapeHtml(`<img src=x onerror="alert(1)">'&`)).toBe(
            "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&#39;&amp;",
        );

        const data: NormalizedReceiptData = {
            sale: {
                uid: "trx-xss-1",
                nomor_transaksi: "TRX-<XSS>",
                created_at: "2026-12-30T10:00:00+07:00",
                user: { name: "Kasir <b>1</b>" },
                items: [
                    {
                        uid: "i-1",
                        nama_produk: "Obat <script>alert(1)</script>",
                        kuantitas: 1,
                        harga_satuan: 10000,
                        subtotal: 10000,
                    },
                ],
                compounded_items: [
                    {
                        nama_racikan: `Puyer <img src=x onerror="alert(1)">`,
                        jenis_racikan: "puyer",
                        jumlah_kemasan: 10,
                        aturan_pakai: "3x1 <b>sesudah makan</b>",
                        total_harga: 25000,
                    },
                ],
                subtotal: 35000,
                diskon: 0,
                pajak: 0,
                total: 35000,
                metode_pembayaran: "cash",
                nominal_bayar: 50000,
                kembalian: 15000,
            },
            setting: {
                app_name: "Apotek <Miset>",
                app_address: "Jl. Test",
                app_phone: "0812",
            },
        };

        const html = buildReceipt58(data);
        expect(html).not.toContain("<script>");
        expect(html).not.toContain('<img src=x onerror="alert(1)">');
        expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
        expect(html).toContain("3x1 &lt;b&gt;sesudah makan&lt;/b&gt;");
        expect(html).toContain("Apotek &lt;Miset&gt;");
    });
});
