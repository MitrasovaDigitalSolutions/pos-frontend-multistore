import type { CartItem, Receipt, ReceiptCompoundedItem, ReceiptItem } from "@/features/checkout/types";
import type { CashDrawerSession } from "@/features/checkout/types/cash-drawer";
import type { Member } from "@/features/master/members/types";
import type { Transaction, TransactionItem } from "@/features/transactions/types";
import { useSettingsStore } from "@/stores/settings-store";
import type {
    CashDepositReceiptData,
    NormalizedCompoundedIngredient,
    NormalizedCompoundedItem,
    NormalizedReceiptData,
    NormalizedReceiptItem,
    NormalizedSaleReceipt,
    ReceiptStoreSetting,
} from "../types/receipt.types";

export const LAST_RECEIPT_STORAGE_KEY = "lastReceiptData";

export interface SaleReceiptFallbacks {
    cashierName?: string | null;
    member?: Member | null;
    cartList?: CartItem[];
    compoundedItems?: ReceiptCompoundedItem[] | NormalizedCompoundedItem[];
    createdAt?: string | null;
    namaTransaksi?: string | null;
}

type PrintableSource = Transaction | Receipt | NormalizedSaleReceipt;

export function getStoreReceiptSetting(): ReceiptStoreSetting {
    const getSetting = useSettingsStore.getState().getSetting;
    return {
        app_name: getSetting("app_name", "MSDS POS"),
        app_address: getSetting("app_address", ""),
        app_phone: getSetting("app_phone", ""),
    };
}

export function computeItemWholesaleDiscount(
    qty: number,
    normalPrice: number,
    hargaGrosir?: number | null,
    minQtyGrosir?: number | null
): number {
    if (
        hargaGrosir !== null &&
        hargaGrosir !== undefined &&
        hargaGrosir > 0 &&
        minQtyGrosir !== null &&
        minQtyGrosir !== undefined &&
        minQtyGrosir > 0 &&
        qty >= minQtyGrosir
    ) {
        const wholesaleQty = Math.floor(qty / minQtyGrosir) * minQtyGrosir;
        const normalQty = qty - wholesaleQty;
        return Math.max(0, qty * normalPrice - (wholesaleQty * hargaGrosir + normalQty * normalPrice));
    }
    return 0;
}

function mapCompoundedIngredients(
    ingredients?: ReadonlyArray<{ nama_produk?: string | null; product?: { nama?: string | null } | null }> | null
): NormalizedCompoundedIngredient[] {
    if (!Array.isArray(ingredients)) return [];
    return ingredients.map((ing) => ({
        nama_produk: ing.nama_produk ?? ing.product?.nama ?? null,
        product: ing.product ? { nama: ing.product.nama ?? null } : null,
    }));
}

export function extractCompoundedItems(
    source?: Partial<PrintableSource> | null
): NormalizedCompoundedItem[] {
    if (!source) return [];

    const rawList =
        Array.isArray(source.compounded_items) && source.compounded_items.length > 0
            ? source.compounded_items
            : Array.isArray(source.prescriptions) && source.prescriptions.length > 0
                ? source.prescriptions
                : Array.isArray(source.prescription_histories) && source.prescription_histories.length > 0
                    ? source.prescription_histories
                    : "prescriptionHistories" in source &&
                      Array.isArray(source.prescriptionHistories) &&
                      source.prescriptionHistories.length > 0
                        ? source.prescriptionHistories
                        : [];

    return rawList.map((comp) => ({
        uid: comp.uid,
        nama_racikan: comp.nama_racikan,
        jenis_racikan:
            ("jenis_racikan" in comp && comp.jenis_racikan
                ? String(comp.jenis_racikan)
                : null) ?? "bungkus",
        jumlah_kemasan: comp.jumlah_kemasan ?? 1,
        aturan_pakai: comp.aturan_pakai ?? null,
        tuslah_fee: comp.tuslah_fee ?? 0,
        embalase_fee: comp.embalase_fee ?? 0,
        total_harga: comp.total_harga ?? 0,
        ingredients: mapCompoundedIngredients(comp.ingredients),
    }));
}

export function hasPrintableItems(source?: Partial<PrintableSource> | null): boolean {
    if (!source) return false;
    const hasRegularItems = Array.isArray(source.items) && source.items.length > 0;
    const hasCompounded = extractCompoundedItems(source).length > 0;
    return hasRegularItems || hasCompounded;
}

function normalizeReceiptItem(
    item: TransactionItem | ReceiptItem | NormalizedReceiptItem,
    cartList?: CartItem[]
): NormalizedReceiptItem {
    const qty = Number(item.kuantitas || 0);
    const hargaSatuan = Number(item.harga_satuan || 0);
    const itemProductUid = "product_uid" in item ? item.product_uid : undefined;

    const cartMatch = cartList?.find(
        (c) =>
            c.product_uid === itemProductUid ||
            c.product_uid === item.uid ||
            c.name === item.nama_produk
    );

    const rawHargaGrosir =
        ("harga_grosir" in item ? item.harga_grosir : undefined) ??
        cartMatch?.harga_grosir ??
        null;
    const rawMinQtyGrosir =
        ("min_qty_grosir" in item ? item.min_qty_grosir : undefined) ??
        cartMatch?.min_qty_grosir ??
        null;

    const hargaGrosir =
        rawHargaGrosir !== null && rawHargaGrosir !== undefined ? Number(rawHargaGrosir) : null;
    const minQtyGrosir =
        rawMinQtyGrosir !== null && rawMinQtyGrosir !== undefined ? Number(rawMinQtyGrosir) : null;

    const explicitDiscount = Number(("diskon_item" in item ? item.diskon_item : 0) || 0);
    const computedDiscount =
        explicitDiscount > 0
            ? explicitDiscount
            : computeItemWholesaleDiscount(qty, hargaSatuan, hargaGrosir, minQtyGrosir);

    const rawSubtotal = "subtotal" in item ? item.subtotal : undefined;
    const subtotal =
        rawSubtotal !== undefined && rawSubtotal !== null
            ? Number(rawSubtotal)
            : Math.max(0, qty * hargaSatuan - computedDiscount);

    return {
        uid: item.uid,
        nama_produk: item.nama_produk || "-",
        kuantitas: qty,
        harga_satuan: hargaSatuan,
        subtotal,
        harga_grosir: hargaGrosir,
        min_qty_grosir: minQtyGrosir,
        diskon_item: computedDiscount,
    };
}

export function normalizeSaleToReceiptData(
    source: PrintableSource,
    fallbacks?: SaleReceiptFallbacks
): NormalizedReceiptData {
    const normalizedItems = (source.items || []).map((item) =>
        normalizeReceiptItem(item, fallbacks?.cartList)
    );

    const extractedCompounded = extractCompoundedItems(source);
    const fallbackCompounded =
        extractedCompounded.length > 0
            ? extractedCompounded
            : (fallbacks?.compoundedItems || []).map((comp) => ({
                  uid: comp.uid,
                  nama_racikan: comp.nama_racikan,
                  jenis_racikan:
                      ("jenis_racikan" in comp && comp.jenis_racikan
                          ? String(comp.jenis_racikan)
                          : null) ?? "bungkus",
                  jumlah_kemasan: comp.jumlah_kemasan ?? 1,
                  aturan_pakai: comp.aturan_pakai ?? null,
                  tuslah_fee: comp.tuslah_fee ?? 0,
                  embalase_fee: comp.embalase_fee ?? 0,
                  total_harga: comp.total_harga ?? 0,
                  ingredients: mapCompoundedIngredients(comp.ingredients),
              }));

    const resolvedCashierName =
        source.user?.name || source.user?.nama || fallbacks?.cashierName || "Kasir";
    const resolvedTimestamp =
        source.tanggal_transaksi ||
        source.created_at ||
        fallbacks?.createdAt ||
        new Date().toISOString();

    const sale: NormalizedSaleReceipt = {
        uid: String(source.uid),
        nomor_transaksi: source.nomor_transaksi || String(source.uid),
        nama_transaksi: source.nama_transaksi ?? fallbacks?.namaTransaksi ?? null,
        tanggal_transaksi: resolvedTimestamp,
        created_at: source.created_at || resolvedTimestamp,
        user: {
            name: resolvedCashierName,
            nama: source.user?.nama ?? resolvedCashierName,
        },
        member: source.member
            ? { nama: source.member.nama, kode: source.member.kode }
            : fallbacks?.member
                ? { nama: fallbacks.member.nama, kode: fallbacks.member.kode }
                : null,
        metode_pembayaran: source.metode_pembayaran ?? "cash",
        subtotal: Number(source.subtotal ?? 0),
        diskon: Number(source.diskon ?? 0),
        diskon_grosir: Number(source.diskon_grosir ?? 0),
        pajak: Number(source.pajak ?? 0),
        total: Number(source.total ?? 0),
        nominal_bayar: source.nominal_bayar ?? null,
        kembalian: source.kembalian ?? null,
        cash_received: source.cash_received ?? null,
        cash_amount: source.cash_amount ?? null,
        card_amount: source.card_amount ?? null,
        debt_amount: source.debt_amount ?? null,
        jenis_kartu: source.jenis_kartu ?? null,
        nomor_kartu_akhir: source.nomor_kartu_akhir ?? null,
        items: normalizedItems,
        compounded_items: fallbackCompounded,
    };

    return {
        sale,
        setting: getStoreReceiptSetting(),
    };
}

export function saveLastReceiptCache(data: NormalizedReceiptData): void {
    if (typeof window === "undefined") return;
    try {
        localStorage.setItem(LAST_RECEIPT_STORAGE_KEY, JSON.stringify(data));
    } catch {
        // Ignore storage quota issues
    }
}

export function loadLastReceiptCache(): NormalizedReceiptData | null {
    if (typeof window === "undefined") return null;
    try {
        const raw = localStorage.getItem(LAST_RECEIPT_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<NormalizedReceiptData>;
        if (parsed && parsed.sale && parsed.setting) {
            return parsed as NormalizedReceiptData;
        }
        return null;
    } catch {
        return null;
    }
}

export function normalizeCashDrawerToDepositData(
    session: CashDrawerSession,
    fallbackCashierName?: string | null
): CashDepositReceiptData {
    const setting = getStoreReceiptSetting();
    return {
        session: {
            opening_balance: Number(session.opening_balance ?? 0),
            cash_sales_total: Number(session.cash_sales_total ?? 0),
            user: {
                name: session.user?.name || fallbackCashierName || "Kasir",
            },
        },
        waktu: new Date().toISOString(),
        app_setting: {
            app_name: setting.app_name,
            app_address: setting.app_address ?? null,
            app_phone: setting.app_phone ?? null,
        },
    };
}
