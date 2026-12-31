import { beforeEach, describe, expect, it } from "vitest";
import {
    LAST_RECEIPT_STORAGE_KEY,
    computeItemWholesaleDiscount,
    extractCompoundedItems,
    hasPrintableItems,
    loadLastReceiptCache,
    normalizeCashDrawerToDepositData,
    normalizeSaleToReceiptData,
    saveLastReceiptCache,
} from "../utils/receipt-normalizer";
import { useSettingsStore } from "@/stores/settings-store";
import type { Receipt } from "@/features/checkout/types";
import type { CashDrawerSession } from "@/features/checkout/types/cash-drawer";

describe("receipt-normalizer", () => {
    beforeEach(() => {
        localStorage.clear();
        useSettingsStore.setState({
            settings: {
                app_name: "Toko Jaya",
                app_address: "Jl. Raya 1",
                app_phone: "08123",
            },
        });
    });

    it("computes item wholesale discount accurately", () => {
        expect(computeItemWholesaleDiscount(7, 50000, 42000, 5)).toBe(40000);
        expect(computeItemWholesaleDiscount(4, 50000, 42000, 5)).toBe(0);
        expect(computeItemWholesaleDiscount(10, 50000, null, 5)).toBe(0);
        expect(computeItemWholesaleDiscount(10, 50000, 42000, 0)).toBe(0);
    });

    it("extracts compounded items across all 4 backend aliases", () => {
        const sampleComp = {
            uid: "c-1",
            nama_racikan: "Puyer Batuk",
            jumlah_kemasan: 10,
            total_harga: 25000,
            ingredients: [{ nama_produk: "Paracetamol" }],
        };

        for (const key of [
            "compounded_items",
            "prescriptions",
            "prescription_histories",
            "prescriptionHistories",
        ]) {
            const extracted = extractCompoundedItems({ [key]: [sampleComp] } as unknown as Partial<Receipt>);
            expect(extracted).toHaveLength(1);
            expect(extracted[0].nama_racikan).toBe("Puyer Batuk");
            expect(extracted[0].jenis_racikan).toBe("bungkus");
            expect(extracted[0].ingredients?.[0]?.nama_produk).toBe("Paracetamol");
        }
    });

    it("checks hasPrintableItems accurately", () => {
        expect(hasPrintableItems(null)).toBe(false);
        expect(hasPrintableItems({ items: [] })).toBe(false);
        expect(hasPrintableItems({ items: [{ uid: "1", nama_produk: "A", kuantitas: 1, harga_satuan: 1000 }] })).toBe(true);
        expect(
            hasPrintableItems({
                items: [],
                compounded_items: [{ uid: "c1", nama_racikan: "R1", jumlah_kemasan: 1, total_harga: 5000, ingredients: [] }],
            })
        ).toBe(true);
    });

    it("normalizes sale receipt with cart wholesale fallback and store settings", () => {
        const source: Receipt = {
            uid: "trx-1",
            nomor_transaksi: "TRX-001",
            subtotal: 310000,
            diskon: 10000,
            pajak: 33000,
            total: 333000,
            metode_pembayaran: "cash",
            nominal_bayar: 350000,
            kembalian: 17000,
            items: [
                {
                    uid: "i-1",
                    product_uid: "p-1",
                    nama_produk: "Air Mineral Dus",
                    kuantitas: 7,
                    harga_satuan: 50000,
                },
            ],
        };

        const normalized = normalizeSaleToReceiptData(source, {
            cashierName: "Kasir Satu",
            cartList: [
                {
                    product_uid: "p-1",
                    name: "Air Mineral Dus",
                    price: 50000,
                    qty: 7,
                    stock: 20,
                    barcode: "POS-GRS-01",
                    is_jasa: false,
                    is_grosir: true,
                    harga_grosir: 42000,
                    min_qty_grosir: 5,
                },
            ],
            namaTransaksi: "Order Budi",
        });

        expect(normalized.setting.app_name).toBe("Toko Jaya");
        expect(normalized.sale.user?.name).toBe("Kasir Satu");
        expect(normalized.sale.nama_transaksi).toBe("Order Budi");
        expect(normalized.sale.items[0].diskon_item).toBe(40000);
        expect(normalized.sale.items[0].subtotal).toBe(310000);

        saveLastReceiptCache(normalized);
        expect(loadLastReceiptCache()?.sale.nomor_transaksi).toBe("TRX-001");

        localStorage.setItem(LAST_RECEIPT_STORAGE_KEY, "{invalid-json");
        expect(loadLastReceiptCache()).toBeNull();
    });

    it("normalizes cash drawer deposit receipt data", () => {
        const deposit = normalizeCashDrawerToDepositData(
            {
                uid: "s-1",
                opening_balance: 200000,
                cash_sales_total: 450000,
            } as CashDrawerSession,
            "Kasir Dua"
        );
        expect(deposit.session.opening_balance).toBe(200000);
        expect(deposit.session.cash_sales_total).toBe(450000);
        expect(deposit.session.user.name).toBe("Kasir Dua");
        expect(deposit.app_setting.app_name).toBe("Toko Jaya");
    });
});
