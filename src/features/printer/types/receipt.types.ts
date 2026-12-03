import type { Receipt } from "@/features/checkout/types";
import type { Transaction } from "@/features/transactions/types";

export interface ReceiptStoreSetting {
    app_name: string;
    app_address?: string | null;
    app_phone?: string | null;
}

export interface NormalizedReceiptItem {
    uid?: string;
    nama_produk: string;
    kuantitas: number;
    harga_satuan: number;
    subtotal: number;
    harga_grosir?: number | null;
    min_qty_grosir?: number | null;
    diskon_item?: number | null;
}

export interface NormalizedCompoundedIngredient {
    nama_produk?: string | null;
    product?: {
        nama?: string | null;
    } | null;
}

export interface NormalizedCompoundedItem {
    uid?: string;
    nama_racikan: string;
    jumlah_kemasan?: number | null;
    aturan_pakai?: string | null;
    tuslah_fee?: number | null;
    embalase_fee?: number | null;
    total_harga?: number | null;
    ingredients?: NormalizedCompoundedIngredient[] | null;
}

export interface NormalizedSaleReceipt {
    uid: string;
    nomor_transaksi?: string | null;
    nama_transaksi?: string | null;
    tanggal_transaksi?: string | null;
    created_at?: string | null;
    user?: {
        name?: string | null;
        nama?: string | null;
    } | null;
    member?: {
        nama?: string | null;
        kode?: string | null;
    } | null;
    metode_pembayaran?: string | null;
    subtotal: number;
    diskon?: number | null;
    diskon_grosir?: number | null;
    pajak?: number | null;
    total: number;
    nominal_bayar?: number | null;
    kembalian?: number | null;
    cash_received?: number | null;
    cash_amount?: number | null;
    card_amount?: number | null;
    debt_amount?: number | null;
    jenis_kartu?: string | null;
    nomor_kartu_akhir?: string | null;
    items: NormalizedReceiptItem[];
    compounded_items?: NormalizedCompoundedItem[];
    prescriptions?: NormalizedCompoundedItem[];
    prescription_histories?: NormalizedCompoundedItem[];
    prescriptionHistories?: NormalizedCompoundedItem[];
}

export interface NormalizedReceiptData {
    sale: NormalizedSaleReceipt;
    setting: ReceiptStoreSetting;
}

export interface CashDepositReceiptData {
    session: {
        opening_balance: number;
        cash_sales_total: number;
        user: {
            name: string;
        };
    };
    waktu: string;
    app_setting: ReceiptStoreSetting;
}

export type ReprintTarget = string | Transaction | Receipt | NormalizedReceiptData;
