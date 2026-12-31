import type { Member } from "@/features/master/members/types";
import type { ProductBatchInfo } from "@/features/master/products/types";
import type { CompoundedItem } from "@/features/pharmacy/types";

export interface CartItem {
    product_uid: string;
    itemId?: number; // backend transaction_item id
    name: string;
    price: number;
    harga_grosir?: number | null;
    min_qty_grosir?: number | null;
    is_grosir?: boolean | null;
    qty: number;
    stock: number;
    barcode: string | null;
    is_jasa?: boolean;
    batches?: ProductBatchInfo[];
}

export interface HoldTransaction {
    uid: string;
    nama_transaksi?: string;
    items_count: number;
    subtotal: number;
    discountType?: "nominal" | "percent";
    discountValue?: number;
    created_at: string;
    items: CartItem[];
    compoundedItems?: CompoundedItem[];
    member?: Member | null;
}

export interface ReceiptItem {
    uid: string;
    product_uid?: string | null;
    nama_produk: string;
    kuantitas: number;
    harga_satuan: number;
    subtotal?: number;
    harga_grosir?: number | null;
    min_qty_grosir?: number | null;
    diskon_item?: number | null;
}

export interface ReceiptCompoundedIngredient {
    nama_produk?: string | null;
    product?: {
        nama?: string | null;
    } | null;
}

export interface ReceiptCompoundedItem {
    uid?: string;
    nama_racikan: string;
    jenis_racikan?: string | null;
    jumlah_kemasan?: number | null;
    aturan_pakai?: string | null;
    tuslah_fee?: number | null;
    embalase_fee?: number | null;
    total_harga?: number | null;
    ingredients?: ReceiptCompoundedIngredient[] | null;
}

export interface Receipt {
    uid: string;
    nomor_transaksi?: string | null;
    nama_transaksi?: string | null;
    tanggal_transaksi?: string | null;
    created_at?: string | null;
    user?: {
        name?: string | null;
        nama?: string | null;
    } | null;
    items: ReceiptItem[];
    compounded_items?: ReceiptCompoundedItem[];
    prescriptions?: ReceiptCompoundedItem[];
    prescription_histories?: ReceiptCompoundedItem[];
    prescriptionHistories?: ReceiptCompoundedItem[];
    subtotal: number;
    diskon?: number;
    diskon_grosir?: number | null;
    pajak: number;
    total: number;
    metode_pembayaran: "cash" | "card" | "debt";
    nominal_bayar?: number;
    kembalian?: number;
    jenis_kartu?: string;
    nomor_kartu_akhir?: string;
    member?: Member | null;
    member_uid?: string | null;
    cash_received?: number;
    cash_amount?: number;
    card_amount?: number;
    debt_amount?: number;
}

export interface TrxItem {
    uid: string;
    product_uid: string;
    nama_produk: string;
    harga_satuan: number;
    kuantitas: number;
    product?: {
        stok?: number;
        barcode?: string | null;
    };
    barcode?: string | null;
}

export interface TrxData {
    items?: TrxItem[];
}

export * from "./cash-drawer";
