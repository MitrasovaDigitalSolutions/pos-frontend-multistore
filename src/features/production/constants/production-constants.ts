import type { ProductionAllocationMethod } from "../types";

export const PRODUCTION_DEFAULT_ALLOCATION_METHOD: ProductionAllocationMethod = "sales_value";

export const PRODUCTION_REJECT_COA_CODE = "5-6500";
export const PRODUCTION_REJECT_COA_LABEL = "Beban Kerugian Reject Produksi";

export const PRODUCTION_ALLOCATION_LABELS: Record<ProductionAllocationMethod, string> = {
    sales_value: "Rasio Harga Jual",
    flat_average: "Rata-Rata Datar",
    actual_hybrid: "BoM Hybrid (Historis)",
    standard: "Standar BoM",
};

export const PRODUCTION_STATUS_OPTIONS = [
    { value: "all", label: "Semua Status" },
    { value: "completed", label: "Selesai (Completed)" },
    { value: "draft", label: "Draft" },
    { value: "void", label: "Dibatalkan (Void)" },
] as const;

export const PRODUCTION_POLICY_NOTES = {
    skuModel:
        "Setiap varian/produk jadi dicatat sebagai item produk terpisah. Biaya reject dicatat terpisah ke beban kerugian — HPP barang bagus tidak naik.",
    marginGross:
        "Belum termasuk biaya proses & gaji bulanan. Komisi cabang tidak di Produksi — diinput per item saat Transfer Stok Konsinyasi.",
    pureRawMaterialHpp:
        "HPP murni dari total Bahan Baku. Pengeluaran langsung batch dicatat ke Pengeluaran Kas terpisah tanpa menaikkan HPP.",
    batchExpensesHint:
        "Dari Master Kategori Pengeluaran (non-bulanan). Langsung potong Kas & masuk Laporan Pengeluaran — tidak menambah HPP.",
} as const;
