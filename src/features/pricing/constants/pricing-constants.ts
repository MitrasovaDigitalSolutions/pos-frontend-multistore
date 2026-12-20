import type {
    ActionSuggestion,
    CostComponentKey,
    MarginMode,
    PricingWarningCode,
    RadarActionFilter,
    RoundingStep,
} from "../types";

export interface CostLayerMeta {
    key: CostComponentKey;
    title: string;
    shortLabel: string;
    subtitle: string;
    sourceLabel: string;
    isOptional?: boolean;
    antiDoubleCountNote?: string;
    accentBadgeClass: string;
    accentBorderClass: string;
    accentBgClass: string;
    barColorClass: string;
}

export const COST_LAYER_ORDER: CostComponentKey[] = [
    "direct_batch_cost",
    "monthly_overhead",
    "raw_material_hpp",
];

export const COST_LAYER_META: Record<CostComponentKey, CostLayerMeta> = {
    direct_batch_cost: {
        key: "direct_batch_cost",
        title: "Biaya Proses per Batch",
        shortLabel: "Biaya Proses",
        subtitle: "Ongkos kerja atau jasa proses yang dicatat langsung pada setiap batch produksi",
        sourceLabel: "Biaya langsung dari catatan produksi batch, dibagi proporsional per unit bagus",
        accentBadgeClass: "bg-indigo-100 text-indigo-800 border-indigo-200",
        accentBorderClass: "border-indigo-200/80",
        accentBgClass: "bg-indigo-50/40",
        barColorClass: "bg-indigo-500",
    },
    monthly_overhead: {
        key: "monthly_overhead",
        title: "Biaya Operasional Bulanan",
        shortLabel: "Operasional Bulanan",
        subtitle: "Listrik, sewa tempat, gaji tetap, dan beban operasional rutin toko per bulan",
        sourceLabel: "Total biaya rutin dalam rentang hari dibagi total unit bagus seluruh produksi toko",
        accentBadgeClass: "bg-amber-100 text-amber-800 border-amber-200",
        accentBorderClass: "border-amber-200/80",
        accentBgClass: "bg-amber-50/40",
        barColorClass: "bg-amber-500",
    },
    raw_material_hpp: {
        key: "raw_material_hpp",
        title: "Tambahan Bahan Penunjang Non-Stok",
        shortLabel: "Bahan Penunjang",
        subtitle: "Opsional — khusus bahan penunjang habis pakai yang tidak dicatat di stok gudang",
        sourceLabel: "Menambah lapisan HPP bahan baku utama dari rata-rata harga beli gudang",
        isOptional: true,
        antiDoubleCountNote:
            "Bahan baku stok gudang sudah dihitung otomatis dari HPP produksi. Jangan masukkan kategori pembelian bahan baku stok ke kotak ini agar biaya tidak terhitung dua kali.",
        accentBadgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
        accentBorderClass: "border-emerald-200/80",
        accentBgClass: "bg-emerald-50/30",
        barColorClass: "bg-emerald-500",
    },
};

export const MARGIN_MODE_META: Record<
    MarginMode,
    { label: string; shortLabel: string; description: string }
> = {
    preserve_net_margin: {
        label: "Jaga Margin Bersih",
        shortLabel: "Jaga Margin",
        description:
            "Mempertahankan persentase margin bersih saat ini agar perubahan harga produk lama tetap wajar.",
    },
    apply_master_margin: {
        label: "Ikuti Margin Master",
        shortLabel: "Margin Master",
        description:
            "Mengalikan target margin dari Master Produk ke total Full Cost. Cocok untuk penetapan harga produk baru.",
    },
};

export const ROUNDING_STEP_OPTIONS: { value: RoundingStep; label: string }[] = [
    { value: 1, label: "Eksak (Rp 1)" },
    { value: 100, label: "Rp 100" },
    { value: 500, label: "Rp 500" },
    { value: 1000, label: "Rp 1.000" },
];

export const LOOKBACK_DAY_OPTIONS: { value: number; label: string }[] = [
    { value: 30, label: "30 Hari" },
    { value: 60, label: "60 Hari" },
    { value: 90, label: "90 Hari" },
];

export const RADAR_FILTER_TABS: { value: RadarActionFilter; label: string }[] = [
    { value: "all", label: "Semua" },
    { value: "increase", label: "Perlu Naik" },
    { value: "decrease", label: "Bisa Turun" },
    { value: "stable", label: "Stabil" },
    { value: "hold", label: "Tertahan" },
    { value: "uncached", label: "Belum Dihitung" },
];

export const ACTION_SUGGESTION_META: Record<
    ActionSuggestion | "uncached",
    { label: string; shortLabel: string; badgeClass: string; headlineClass: string }
> = {
    increase: {
        label: "Disarankan Naik Harga",
        shortLabel: "Naik Harga",
        badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
        headlineClass: "text-rose-700",
    },
    decrease: {
        label: "Berpeluang Turun Harga",
        shortLabel: "Bisa Turun",
        badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
        headlineClass: "text-sky-700",
    },
    stable: {
        label: "Harga Sudah Stabil",
        shortLabel: "Stabil",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        headlineClass: "text-emerald-700",
    },
    hold: {
        label: "Rekomendasi Tertahan",
        shortLabel: "Tertahan",
        badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
        headlineClass: "text-amber-700",
    },
    uncached: {
        label: "Belum Dihitung",
        shortLabel: "Belum Dihitung",
        badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
        headlineClass: "text-slate-600",
    },
};

export const WARNING_META: Record<
    PricingWarningCode,
    { title: string; fallbackMessage: string; ctaLabel?: string }
> = {
    no_pricing_expenses: {
        title: "Belum Ada Biaya Tambahan Terpetakan",
        fallbackMessage:
            "Belum ada kategori biaya yang dimasukkan ke perhitungan harga. Petakan biaya proses atau operasional agar Full Cost lebih akurat.",
        ctaLabel: "Atur Pemetaan Biaya",
    },
    insufficient_production_data: {
        title: "Data Produksi Belum Mencukupi",
        fallbackMessage:
            "Belum ada produksi selesai pada rentang evaluasi ini. Rekomendasi ditahan sementara agar biaya operasional per unit tidak melambung.",
    },
    no_recent_product_batch: {
        title: "Belum Ada Batch Terbaru Produk Ini",
        fallbackMessage:
            "Produk ini belum diproduksi pada rentang evaluasi. Biaya proses langsung sementara bernilai Rp 0 dan hanya menghitung bahan baku + biaya bulanan.",
    },
    abnormal_overhead_spike: {
        title: "Lonjakan Biaya Bulanan per Unit Terdeteksi",
        fallbackMessage:
            "Volume produksi periode ini lebih rendah dari biasanya sehingga porsi biaya bulanan per unit melonjak. Pertimbangkan memakai rentang evaluasi 90 hari.",
        ctaLabel: "Gunakan Evaluasi 90 Hari",
    },
    high_master_margin_warning: {
        title: "Kenaikan Harga Cukup Tinggi (> 25%)",
        fallbackMessage:
            "Pemakaian margin master menghasilkan lonjakan harga signifikan. Anda dapat kembali ke mode Jaga Margin Bersih jika ingin kenaikan yang lebih moderat.",
        ctaLabel: "Kembali ke Mode Jaga Margin",
    },
    within_stability_threshold: {
        title: "Selisih Masih Dalam Batas Wajar",
        fallbackMessage:
            "Selisih terhadap harga berlaku masih di bawah batas perubahan minimal toko, sehingga harga jual saat ini masih aman dipertahankan.",
    },
};

export const PRICE_LOG_SOURCE_LABELS: Record<string, string> = {
    price_recommendation: "Rekomendasi Harga",
    production: "Produksi",
    receiving: "Penerimaan Barang",
    manual: "Ubah Manual",
    product_update: "Edit Master Produk",
};
