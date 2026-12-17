import type { Product } from "@/features/master/products/types";

export type ProductionStatus = "draft" | "completed" | "void";

export type AdditionalCostCalculationType = "total" | "per_unit";

export type ProductionAllocationMethod =
    | "sales_value"
    | "flat_average"
    | "actual_hybrid"
    | "standard";

export interface ProductionUser {
    uid: string;
    name: string;
    email?: string;
}

export interface ProductionCashAccountSummary {
    uid: string;
    nama: string;
    tipe: string;
    saldo?: number;
}

export interface ProductionExpenseCategoryCoaSummary {
    uid?: string;
    kode: string;
    nama: string;
}

export interface ProductionExpenseCategorySummary {
    uid: string;
    nama: string;
    is_recurring?: boolean;
    chart_of_account_uid?: string | null;
    coa?: ProductionExpenseCategoryCoaSummary | null;
}

export interface ProductionExpenseSummary {
    uid: string;
    nomor_pengeluaran?: string | null;
    status?: string | null;
    amount?: number;
}

export interface ProductionMaterial {
    uid: string;
    production_uid?: string | null;
    product_uid: string;
    kuantitas: number;
    harga_satuan: number;
    subtotal: number;
    keterangan?: string | null;
    product?: Product;
}

export interface ProductionAdditionalCost {
    uid?: string;
    production_uid?: string | null;
    expense_category_uid?: string;
    expense_uid?: string | null;
    nama_biaya: string;
    tipe_hitung?: AdditionalCostCalculationType;
    tarif?: number | null;
    nominal: number;
    expense_category?: ProductionExpenseCategorySummary | null;
    expenseCategory?: ProductionExpenseCategorySummary | null;
    expense?: ProductionExpenseSummary | null;
    created_at?: string;
    updated_at?: string;
}

export interface ProductionOutput {
    uid: string;
    production_uid?: string | null;
    product_uid: string;
    kuantitas: number;
    reject_kuantitas?: number;
    recommended_hpp_satuan?: number;
    hpp_satuan: number;
    subtotal_hpp: number;
    nilai_reject?: number;
    update_harga_jual?: boolean;
    harga_jual_lama?: number;
    harga_jual_baru?: number | null;
    margin_baru?: number | null;
    product?: Product;
}

export interface Production {
    uid: string;
    store_uid?: string;
    cash_account_uid?: string | null;
    cash_account?: ProductionCashAccountSummary | null;
    cashAccount?: ProductionCashAccountSummary | null;
    nomor_produksi: string;
    tanggal?: string | null;
    tanggal_mulai?: string | null;
    tanggal_selesai?: string | null;
    status: ProductionStatus;
    catatan?: string | null;
    total_biaya_bahan: number;
    total_biaya_tambahan?: number;
    total_biaya_bersih?: number;
    metode_alokasi?: ProductionAllocationMethod;
    total_qty_output?: number;
    total_qty_reject?: number;
    total_nilai_reject?: number;
    voided_at?: string | null;
    created_by_user?: string | null;
    created_at: string;
    updated_at?: string;
    user?: ProductionUser | null;
    materials?: ProductionMaterial[];
    additional_costs?: ProductionAdditionalCost[];
    additionalCosts?: ProductionAdditionalCost[];
    outputs?: ProductionOutput[];
}

// ─── BoM (Legacy Passive) & Costing Preview Types ───────────────────────────

export interface BomCalculateOutputItem {
    product_uid: string;
    kuantitas: number;
}

export interface BomCalculateRequest {
    outputs: BomCalculateOutputItem[];
}

export interface BomMaterialRecommendation {
    material_product_uid: string;
    nama: string;
    satuan: string;
    barcode?: string | null;
    tipe_komponen?: string | null;
    stok_tersedia: number;
    harga_satuan: number;
    total_kebutuhan: number;
    estimasi_subtotal: number;
    stok_cukup: boolean;
}

export interface BomCalculateResponse {
    materials: BomMaterialRecommendation[];
    total_estimasi_biaya: number;
}

export interface HppPreviewOutputItem {
    uid?: string;
    product_uid: string;
    product_nama?: string;
    satuan?: string;
    kuantitas: number;
    reject_kuantitas?: number;
    recommended_hpp_satuan?: number;
    hpp_satuan: number;
    subtotal_hpp: number;
    nilai_reject?: number;
    update_harga_jual?: boolean;
    harga_jual_lama?: number;
    harga_jual_baru?: number | null;
    margin_baru?: number | null;
}

export interface HppPreviewResponse {
    metode_alokasi?: ProductionAllocationMethod;
    cash_account_uid?: string | null;
    total_biaya_bahan: number;
    total_biaya_tambahan: number;
    total_biaya_bersih: number;
    total_qty_output: number;
    total_qty_reject?: number;
    total_alokasi_hpp: number;
    total_nilai_reject?: number;
    outputs: HppPreviewOutputItem[];
    materials: ProductionMaterial[];
    additional_costs: ProductionAdditionalCost[];
}

export interface ProductionListParams {
    page?: number;
    per_page?: number;
    dari?: string;
    sampai?: string;
    dari_mulai?: string;
    sampai_mulai?: string;
    dari_selesai?: string;
    sampai_selesai?: string;
    q?: string;
    status?: string;
    sort_by?: string;
    sort_order?: "asc" | "desc";
}

export interface ProductionFinalizeInput {
    tanggal_selesai?: string | null;
    cash_account_uid?: string | null;
}
