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
    jenis_racikan?: string | null;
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

export interface FlutterSaleReceiptItemPayload {
    nama_produk: string;
    qty: number;
    harga_satuan_formatted: string;
    subtotal_formatted: string;
    potongan_grosir_formatted?: string;
}

export interface FlutterSaleCompoundedPayload {
    title: string;
    qty_label: string;
    signa?: string;
    total_formatted: string;
}

export interface FlutterPaymentRowPayload {
    label: string;
    value: string;
    bold?: boolean;
    sub_note?: boolean;
}

export interface FlutterSaleReceiptPayload {
    type: "sale";
    store_name: string;
    store_address?: string;
    store_phone?: string;
    is_offline: boolean;
    cashier_name: string;
    terminal: string;
    trx_number: string;
    date_formatted: string;
    member_display?: string;
    items: FlutterSaleReceiptItemPayload[];
    compounded_items: FlutterSaleCompoundedPayload[];
    subtotal_formatted: string;
    diskon_formatted?: string;
    diskon_grosir_formatted?: string;
    pajak_formatted?: string;
    total_formatted: string;
    payment_rows: FlutterPaymentRowPayload[];
    footer_lines: string[];
}

export interface FlutterDepositReceiptSectionPayload {
    label: string;
    amount_formatted: string;
}

export interface FlutterDepositReceiptPayload {
    type: "deposit";
    store_name: string;
    store_address?: string;
    title: string;
    waktu_formatted: string;
    cashier_name: string;
    sections: FlutterDepositReceiptSectionPayload[];
    footer: string;
}

export type FlutterReceiptPayload =
    | FlutterSaleReceiptPayload
    | FlutterDepositReceiptPayload;
