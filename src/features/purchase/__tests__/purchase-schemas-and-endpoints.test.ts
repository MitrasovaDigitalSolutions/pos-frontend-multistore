import { describe, expect, it } from "vitest";
import { ENDPOINTS } from "@/shared/api/endpoints";
import {
    purchaseOrderBulkItemsSchema,
    purchaseOrderHeaderSchema,
} from "../schemas/order-schema";
import {
    receivingHeaderSchema,
    receivingItemSchema,
} from "../schemas/receiving-schema";
import { bulkPaymentSchema, paymentSchema } from "../schemas/payment-schema";
import {
    purchaseReturnBulkItemsSchema,
    purchaseReturnHeaderSchema,
} from "../schemas/return-schema";
import { receivingFinalizeSchema } from "../components/receiving/receiving-finalize-dialog";
import { voidPaymentSchema } from "../components/payment/void-payment-dialog";
import { returnFinalizeSchema } from "../components/return/return-finalize-dialog";

describe("Wave 4 — Purchasing Endpoints & Schemas", () => {
    it("W4-B1: OUTSTANDING_RECEIVINGS uses 'unpaid' instead of typo 'unpauid'", () => {
        expect(ENDPOINTS.PURCHASE.PAYMENT.OUTSTANDING_RECEIVINGS).toContain("unpaid");
        expect(ENDPOINTS.PURCHASE.PAYMENT.OUTSTANDING_RECEIVINGS).not.toContain("unpauid");
    });

    describe("purchaseOrder schemas", () => {
        it("validates PO header and normalizes empty notes to null", () => {
            const ok = purchaseOrderHeaderSchema.parse({
                supplier_uid: "sup-1",
                tanggal_po: "2026-12-30",
                catatan: "",
            });
            expect(ok.catatan).toBeNull();

            const missingSupplier = purchaseOrderHeaderSchema.safeParse({
                supplier_uid: "",
                tanggal_po: "2026-12-30",
            });
            expect(missingSupplier.success).toBe(false);
        });

        it("requires at least 1 PO item with qty >= 1 and price >= 0", () => {
            expect(purchaseOrderBulkItemsSchema.safeParse({ items: [] }).success).toBe(false);
            expect(
                purchaseOrderBulkItemsSchema.safeParse({
                    items: [{ product_uid: "p-1", kuantitas: 0, harga_estimasi: 1000 }],
                }).success,
            ).toBe(false);
            expect(
                purchaseOrderBulkItemsSchema.safeParse({
                    items: [{ product_uid: "p-1", kuantitas: "3", harga_estimasi: "15000" }],
                }).success,
            ).toBe(true);
        });
    });

    describe("receiving schemas", () => {
        it("requires supplier when no PO is linked, allows empty supplier when PO is linked", () => {
            const noPoNoSup = receivingHeaderSchema.safeParse({
                purchase_order_uid: null,
                supplier_uid: "",
                tanggal_terima: "2026-12-30",
            });
            expect(noPoNoSup.success).toBe(false);

            const withPoNoSup = receivingHeaderSchema.safeParse({
                purchase_order_uid: "po-1",
                supplier_uid: null,
                tanggal_terima: "2026-12-30",
            });
            expect(withPoNoSup.success).toBe(true);
        });

        it("parses receivingItemSchema with batch/ED and numeric coercion", () => {
            const parsed = receivingItemSchema.parse({
                product_uid: "p-1",
                kuantitas: "5",
                harga_beli: "10000",
                update_harga_jual: true,
                harga_jual_baru: "15000",
                margin_baru: "50",
                batch_number: "BTH-01",
                expired_date: "2027-06-30",
            });
            expect(parsed.kuantitas).toBe(5);
            expect(parsed.harga_jual_baru).toBe(15000);
            expect(parsed.batch_number).toBe("BTH-01");
        });

        it("W4-B2: receivingFinalizeSchema requires cash account for cash/DP and rejects DP > nilai_faktur", () => {
            const cashWithoutAccount = receivingFinalizeSchema.safeParse({
                nilai_faktur: 100000,
                metode_transaksi: "cash",
                cash_account_uid: null,
            });
            expect(cashWithoutAccount.success).toBe(false);

            const creditWithDpNoAccount = receivingFinalizeSchema.safeParse({
                nilai_faktur: 100000,
                metode_transaksi: "credit",
                nominal_bayar: 25000,
                cash_account_uid: null,
            });
            expect(creditWithDpNoAccount.success).toBe(false);

            const creditDpOverInvoice = receivingFinalizeSchema.safeParse({
                nilai_faktur: 100000,
                metode_transaksi: "credit",
                nominal_bayar: 150000,
                cash_account_uid: "cash-1",
            });
            expect(creditDpOverInvoice.success).toBe(false);
            if (!creditDpOverInvoice.success) {
                expect(creditDpOverInvoice.error.issues[0]?.path).toEqual(["nominal_bayar"]);
                expect(creditDpOverInvoice.error.issues[0]?.message).toContain("DP");
            }

            const validCreditZeroDp = receivingFinalizeSchema.safeParse({
                nilai_faktur: 100000,
                metode_transaksi: "credit",
                nominal_bayar: 0,
                cash_account_uid: null,
            });
            expect(validCreditZeroDp.success).toBe(true);
        });
    });

    describe("payment & void schemas", () => {
        it("validates single and bulk payment schemas", () => {
            expect(
                paymentSchema.safeParse({
                    receiving_uid: "rec-1",
                    jumlah_bayar: 0,
                    tanggal_bayar: "2026-12-30",
                    cash_account_uid: "cash-1",
                    metode_pembayaran: "Cash",
                }).success,
            ).toBe(false);

            expect(
                bulkPaymentSchema.safeParse({
                    receiving_uids: [],
                    tanggal_bayar: "2026-12-30",
                    cash_account_uid: "cash-1",
                    metode_pembayaran: "cash",
                }).success,
            ).toBe(false);

            expect(
                bulkPaymentSchema.safeParse({
                    receiving_uids: ["rec-1", "rec-2"],
                    tanggal_bayar: "2026-12-30",
                    cash_account_uid: "cash-1",
                    metode_pembayaran: "bank_transfer",
                }).success,
            ).toBe(true);
        });

        it("W4-B3: voidPaymentSchema rejects whitespace-only reason", () => {
            expect(voidPaymentSchema.safeParse({ alasan: "   " }).success).toBe(false);
            const ok = voidPaymentSchema.parse({ alasan: "  Salah nominal  " });
            expect(ok.alasan).toBe("Salah nominal");
        });
    });

    describe("purchaseReturn schemas", () => {
        it("validates return header, bulk items, and finalize resolution rules", () => {
            expect(
                purchaseReturnHeaderSchema.safeParse({
                    receiving_uid: "rec-1",
                    supplier_uid: "sup-1",
                    tanggal_retur: "2026-12-30",
                }).success,
            ).toBe(true);

            expect(
                purchaseReturnBulkItemsSchema.safeParse({
                    items: [{ product_uid: "p-1", kuantitas: 0, harga_beli: 1000, alasan: "damaged" }],
                }).success,
            ).toBe(false);

            // refund without cash account rejected
            expect(
                returnFinalizeSchema.safeParse({
                    resolution_type: "refund",
                    cash_account_uid: null,
                }).success,
            ).toBe(false);

            // credit without stock_receiving_uid rejected
            expect(
                returnFinalizeSchema.safeParse({
                    resolution_type: "credit",
                    stock_receiving_uid: null,
                }).success,
            ).toBe(false);

            // credit overflow without cash account rejected
            expect(
                returnFinalizeSchema.safeParse({
                    resolution_type: "credit",
                    stock_receiving_uid: "rec-1",
                    total_nominal: 200000,
                    sisa_hutang: 100000,
                    cash_account_uid: null,
                }).success,
            ).toBe(false);

            // credit overflow with cash account accepted
            expect(
                returnFinalizeSchema.safeParse({
                    resolution_type: "credit",
                    stock_receiving_uid: "rec-1",
                    total_nominal: 200000,
                    sisa_hutang: 100000,
                    cash_account_uid: "cash-1",
                }).success,
            ).toBe(true);
        });
    });
});
