export type CostComponentKey = "raw_material_hpp" | "direct_batch_cost" | "monthly_overhead";

export type MarginMode = "preserve_net_margin" | "apply_master_margin";

export type RoundingStep = 1 | 100 | 500 | 1000;

export type ActionSuggestion = "increase" | "decrease" | "stable" | "hold";

export type RadarActionFilter = "all" | ActionSuggestion | "uncached";

export type RecommendationStatus = "calculated" | "applied" | "superseded";

export type PricingWarningCode =
    | "no_pricing_expenses"
    | "insufficient_production_data"
    | "no_recent_product_batch"
    | "abnormal_overhead_spike"
    | "high_master_margin_warning"
    | "within_stability_threshold";

export type PricingWarningSeverity = "info" | "warning";

export interface PricingWarning {
    code: PricingWarningCode;
    severity: PricingWarningSeverity;
    message: string;
    overhead_90d_per_unit?: number;
}

export interface CostCategoryCoaRef {
    uid: string;
    kode: string;
    nama: string;
}

export interface CostCategoryChip {
    expense_category_uid: string;
    nama: string;
    keterangan: string | null;
    is_recurring: boolean;
    coa: CostCategoryCoaRef | null;
    amount_window: number;
    cost_component: CostComponentKey | null;
    catatan: string | null;
}

export interface CostMappingComponent {
    key: CostComponentKey;
    order: number;
    name: string;
    primary_source: string;
    description: string;
    safety_note: string | null;
    categories_count: number;
    amount_window: number;
    categories: CostCategoryChip[];
}

export interface CostMappingSummary {
    total_layers: number;
    total_categories: number;
    assigned_count: number;
    unassigned_count: number;
    progress_percent: number;
    assigned_window_total: number;
    unassigned_window_total: number;
}

export interface CostMappingBoardData {
    lookback_days: number;
    window_start: string;
    window_end: string;
    summary: CostMappingSummary;
    components: CostMappingComponent[];
    unassigned_categories: CostCategoryChip[];
}

export interface SyncCostMappingItem {
    expense_category_uid: string;
    cost_component: CostComponentKey | null;
    catatan?: string | null;
}

export interface SyncCostMappingsPayload {
    mappings: SyncCostMappingItem[];
    lookback_days?: number;
    as_of_date?: string;
}

export interface PricingSettingsSummary {
    margin_mode: MarginMode;
    min_change_threshold: number;
    rounding_step: RoundingStep;
    lookback_days: number;
}

export interface RadarSummary {
    total_products: number;
    increase: number;
    decrease: number;
    stable: number;
    hold: number;
    uncached: number;
    fresh: number;
}

export interface RadarItem {
    product_uid: string;
    nama: string;
    barcode: string | null;
    category_nama: string | null;
    current_selling_price: number;
    raw_material_hpp_current: number;
    previous_raw_material_hpp: number | null;
    previous_full_cost_per_unit: number | null;
    direct_production_cost_per_unit: number | null;
    general_overhead_per_unit: number | null;
    full_cost_per_unit: number | null;
    actual_net_margin_percent: number | null;
    target_margin_percent: number | null;
    recommended_selling_price: number | null;
    applied_selling_price: number | null;
    price_delta: number | null;
    action_suggestion: ActionSuggestion | "uncached" | null;
    status: RecommendationStatus | "uncached" | null;
    is_fresh: boolean;
    calculated_at: string | null;
    warnings: PricingWarning[];
}

export interface RadarMappedCosts {
    window_start: string;
    window_end: string;
    assigned_window_total: number;
    direct_batch_total: number;
    monthly_overhead_total: number;
    raw_material_extra_total: number;
}

export interface RadarSummaryResponseData {
    settings: PricingSettingsSummary;
    summary: RadarSummary;
    mapped_costs: RadarMappedCosts;
}

export interface RadarQueryParams {
    page?: number;
    per_page?: number;
    action?: RadarActionFilter;
    search?: string;
    category_uid?: string;
}

export interface BulkCalculatePayload {
    product_uids?: string[];
    limit?: number;
    offset?: number;
    only_stale?: boolean;
    margin_mode?: MarginMode;
    rounding_step?: RoundingStep;
    min_change_threshold?: number;
    lookback_days?: number;
    as_of_date?: string;
}

export interface BreakdownCategoryAllocation {
    expense_category_uid: string;
    nama: string;
    amount_window?: number;
    allocated_total?: number;
    per_unit?: number;
}

export interface BreakdownDirectBatch {
    production_uid: string;
    nomor_produksi: string;
    product_good_qty: number;
    batch_good_qty: number;
    allocated_direct_cost: number;
}

export interface BreakdownPresets {
    exact: number;
    round_500: number;
    round_1000: number;
}

export interface RecommendationBreakdown {
    raw_material_hpp_base: number;
    raw_material_extra_per_unit: number;
    raw_material_extra_categories: BreakdownCategoryAllocation[];
    direct_batch_total_allocated: number;
    direct_batch_categories: BreakdownCategoryAllocation[];
    direct_batches: BreakdownDirectBatch[];
    monthly_overhead_total: number;
    monthly_overhead_categories: BreakdownCategoryAllocation[];
    presets: BreakdownPresets;
    deltas_vs_previous: {
        raw_material_hpp_delta: number | null;
        full_cost_delta: number | null;
    };
}

export interface PricingUserRef {
    uid: string;
    name: string;
}

export interface ProductPriceRecommendation {
    uid: string;
    store_uid: string;
    product_uid: string;
    lookback_days: number;
    window_start: string;
    window_end: string;
    margin_mode: MarginMode;
    total_store_production_qty: number;
    product_production_qty: number;
    raw_material_hpp: number;
    direct_production_cost_per_unit: number;
    general_overhead_per_unit: number;
    full_cost_per_unit: number;
    previous_raw_material_hpp: number | null;
    previous_full_cost_per_unit: number | null;
    current_selling_price: number;
    master_margin_percent: number;
    actual_net_margin_percent: number;
    target_margin_percent: number;
    rounding_step: RoundingStep;
    min_change_threshold: number;
    raw_recommended_price: number;
    recommended_selling_price: number;
    applied_selling_price: number | null;
    price_delta: number;
    price_delta_percent: number;
    action_suggestion: ActionSuggestion;
    status: RecommendationStatus;
    warnings_json: PricingWarning[];
    breakdown_json: RecommendationBreakdown;
    catatan?: string | null;
    calculated_at: string;
    expires_at: string | null;
    applied_at: string | null;
    calculated_by?: PricingUserRef | null;
    applied_by?: PricingUserRef | null;
}

export interface BulkCalculateResponseData {
    recalculated_count: number;
    total_products: number;
    processed_offset: number;
    limit: number;
    next_offset: number | null;
    has_more: boolean;
    summary: {
        increase: number;
        decrease: number;
        stable: number;
        hold: number;
    };
}

export interface ProductRecommendationResponseData {
    recommendation: ProductPriceRecommendation;
    cache_hit: boolean;
}

export interface CalculateProductPricePayload {
    margin_mode?: MarginMode;
    target_margin_percent?: number | null;
    rounding_step?: RoundingStep;
    min_change_threshold?: number;
    lookback_days?: number;
    as_of_date?: string;
}

export interface ApplyProductPricePayload {
    recommendation_uid?: string;
    final_selling_price?: number;
    catatan?: string;
}

export interface ApplyProductPriceResponseData {
    recommendation: ProductPriceRecommendation;
    product_uid: string;
    store_uid: string;
    applied_selling_price: number;
}

export interface ProductPriceLog {
    uid: string;
    product_uid: string;
    store_uid: string | null;
    store?: { uid: string; nama: string } | null;
    harga_beli_lama: number | null;
    harga_beli_baru: number | null;
    harga_beli_avg_lama: number | null;
    harga_beli_avg_baru: number | null;
    harga_jual_lama: number | null;
    harga_jual_baru: number | null;
    sumber: string | null;
    referensi_uid: string | null;
    catatan: string | null;
    created_by_user?: string | null;
    user?: PricingUserRef | null;
    created_at: string;
}
