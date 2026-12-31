import { describe, expect, it } from "vitest";
import type { CashLedger } from "../api/cash-api";
import { cashAccountSchema, debitCreditSchema, transferSchema } from "../schemas/cash-schema";
import { getCategoryMeta, getMovementDirection } from "../utils/ledger-helpers";

function makeLedger(partial: Partial<CashLedger>): CashLedger {
    return {
        uid: "led-1",
        cash_account_uid: "cash-main",
        amount: 10000,
        tipe: "debit",
        kategori: "",
        created_at: "2026-12-30T10:00:00Z",
        ...partial,
    };
}

describe("Wave 5 — Cash Ledger Helpers & Schemas", () => {
    it("getMovementDirection treats >= 0 as debit and < 0 as credit", () => {
        expect(getMovementDirection(makeLedger({ amount: 50000 }))).toBe("debit");
        expect(getMovementDirection(makeLedger({ amount: 0 }))).toBe("debit");
        expect(getMovementDirection(makeLedger({ amount: -1000 }))).toBe("credit");
    });

    it("getCategoryMeta resolves all known categories", () => {
        expect(getCategoryMeta(makeLedger({ kategori: "expense_payment" })).label).toBe("Pengeluaran");
        expect(getCategoryMeta(makeLedger({ kategori: "sale_cash" })).label).toBe("Penjualan POS");
        expect(getCategoryMeta(makeLedger({ kategori: "supplier_payment" })).label).toBe("Bayar Supplier");
        expect(getCategoryMeta(makeLedger({ kategori: "purchase_return" })).label).toBe("Retur Pembelian");
        expect(getCategoryMeta(makeLedger({ kategori: "cash_drawer_open" })).label).toBe("Buka Laci Kas");
        expect(getCategoryMeta(makeLedger({ kategori: "cash_drawer_close" })).label).toBe("Tutup Laci Kas");
        expect(getCategoryMeta(makeLedger({ kategori: "drawer_in" })).label).toBe("Mutasi Laci");
        expect(getCategoryMeta(makeLedger({ kategori: "stock_receive" })).label).toBe("Penerimaan Stok");
        expect(getCategoryMeta(makeLedger({ kategori: "member_debt" })).label).toBe("Bayar Member");
        expect(getCategoryMeta(makeLedger({ tipe: "transfer", kategori: "internal" })).label).toBe("Transfer Kas");
        expect(getCategoryMeta(makeLedger({ kategori: "other_custom" })).label).toBe("OTHER CUSTOM");
    });

    it("W5-B1 / W5-T4: resolves movement with only store_remittance_uid (even tipe='transfer') as Setoran Toko", () => {
        const outMeta = getCategoryMeta(
            makeLedger({
                store_remittance_uid: "rmt-1",
                tipe: "transfer",
                kategori: "transfer_out",
                amount: -180000,
            }),
        );
        expect(outMeta.label).toBe("Setoran Toko");
        expect(outMeta.subLabel).toBe("Ke Pusat");

        const inMeta = getCategoryMeta(
            makeLedger({
                store_remittance_uid: "rmt-1",
                tipe: "transfer",
                kategori: "transfer_in",
                amount: 180000,
            }),
        );
        expect(inMeta.label).toBe("Setoran Toko");
        expect(inMeta.subLabel).toBe("Dari Cabang");
    });

    it("validates debitCreditSchema, transferSchema, and cashAccountSchema (W5-B2)", () => {
        expect(debitCreditSchema.safeParse({ amount: "0" }).success).toBe(false);
        expect(debitCreditSchema.parse({ amount: "25000", catatan: "" })).toEqual({
            amount: 25000,
            chart_of_account_uid: null,
            kategori: null,
            catatan: null,
        });

        expect(
            transferSchema.safeParse({
                from_account_uid: "cash-1",
                to_account_uid: "cash-1",
                amount: 5000,
            }).success,
        ).toBe(false);
        expect(
            transferSchema.safeParse({
                from_account_uid: "cash-1",
                to_account_uid: "cash-2",
                amount: -100,
            }).success,
        ).toBe(false);
        expect(
            transferSchema.safeParse({
                from_account_uid: "cash-1",
                to_account_uid: "cash-2",
                amount: "50000",
            }).success,
        ).toBe(true);

        expect(
            cashAccountSchema.safeParse({
                nama: "   ",
                tipe: "cash",
            }).success,
        ).toBe(false);
        expect(
            cashAccountSchema.parse({
                nama: "  Kas Kecil  ",
                tipe: "bank",
                saldo_awal: "100000",
            }).nama,
        ).toBe("Kas Kecil");
    });
});
