export const STORE_HQ = {
    uid: "store-1",
    nama: "Miset Konveksi",
    kode: "MSK-01",
    alamat: "Jl. Pusat No. 1",
    telepon: "021-111111",
    is_central: true,
    is_active: true,
    status: "active",
};

export const STORE_BRANCH = {
    uid: "store-2",
    nama: "Miset Cabang Timur",
    kode: "MSK-02",
    alamat: "Jl. Cabang No. 2",
    telepon: "021-222222",
    is_central: false,
    is_active: true,
    status: "active",
};

export const STORE = STORE_HQ;

export const USERS = {
    owner_admin: {
        uid: "user-admin",
        name: "Miset Owner",
        username: "owner_admin",
        email: "owner@miset.test",
        roles: ["admin"],
        permissions: [
            "view_production",
            "manage_production",
            "manage_expenses",
            "manage_cash_accounts",
            "manage_purchase",
            "view_purchase",
            "view_inventory",
            "manage_inventory",
            "manage_products",
            "manage_users",
            "view_users",
            "manage_stores",
            "manage_settings",
            "view_reports",
            "create_sales",
            "view_sales",
            "view_cash_drawer",
            "manage_cash_drawer",
        ],
        store_uid: "store-1",
        stores: [STORE_HQ],
        status: "active",
    },
    operator_prod: {
        uid: "user-prod",
        name: "Operator Produksi",
        username: "operator_prod",
        email: "operator@miset.test",
        roles: ["supervisor"],
        permissions: ["view_production", "manage_production", "view_inventory"],
        store_uid: "store-1",
        stores: [STORE_HQ],
        status: "active",
    },
    multi_admin: {
        uid: "user-multi-admin",
        name: "Admin Multi Toko",
        username: "multi_admin",
        email: "multi@miset.test",
        roles: ["admin"],
        permissions: [
            "view_production",
            "manage_production",
            "manage_expenses",
            "manage_cash_accounts",
            "manage_purchase",
            "view_purchase",
            "view_inventory",
            "manage_inventory",
            "manage_products",
            "manage_users",
            "view_users",
            "manage_stores",
            "manage_settings",
            "view_reports",
            "create_sales",
            "view_sales",
            "view_cash_drawer",
            "manage_cash_drawer",
            "view_remittances",
            "verify_remittances",
            "manage_remittances",
            "view_stock_transfers",
            "manage_stock_transfers",
            "view_request_transfers",
            "manage_request_transfers",
        ],
        store_uid: "store-1",
        stores: [STORE_HQ, STORE_BRANCH],
        status: "active",
    },
    kasir_user: {
        uid: "user-kasir",
        name: "Kasir Toko",
        username: "kasir_user",
        email: "kasir@miset.test",
        roles: ["kasir"],
        permissions: ["create_sales", "view_sales", "operate_cash_drawer"],
        store_uid: "store-1",
        stores: [STORE_HQ],
        status: "active",
    },
    manager_branch: {
        uid: "user-manager-branch",
        name: "Manajer Cabang",
        username: "manager_branch",
        email: "manajer@miset.test",
        roles: ["manajer_toko"],
        permissions: [
            "view_reports",
            "view_products",
            "manage_products",
            "view_users",
            "manage_settings",
            "view_purchase",
            "manage_purchase",
            "view_inventory",
            "manage_inventory",
            "view_remittances",
            "create_remittances",
            "view_stock_transfers",
            "manage_stock_transfers",
            "view_request_transfers",
            "manage_request_transfers",
        ],
        store_uid: "store-2",
        stores: [STORE_BRANCH],
        status: "active",
    },
    nostore_user: {
        uid: "user-nostore",
        name: "User Tanpa Toko",
        username: "nostore_user",
        email: "nostore@miset.test",
        roles: ["admin"],
        permissions: ["view_reports"],
        store_uid: null,
        stores: [],
        status: "active",
    },
};

export const BASE_PRODUCTS = [
    {
        uid: "kain-maroon",
        nama: "Kain Combed 24s Maroon Tua",
        barcode: "MAT-KAIN-24S",
        harga: 0,
        harga_jual: 0,
        harga_beli: 118000,
        harga_beli_avg: 118000,
        stok: 25.4,
        satuan: "kg",
        unit: { uid: "u-kg", nama: "Kilogram", simbol: "kg" },
        is_raw_material: true,
        is_jasa: false,
        status: "active",
    },
    {
        uid: "kain-habis",
        nama: "Rib 24s Maroon Tua",
        barcode: "MAT-RIB-24S",
        harga: 0,
        harga_jual: 0,
        harga_beli: 128500,
        harga_beli_avg: 128500,
        stok: 1,
        satuan: "kg",
        unit: { uid: "u-kg", nama: "Kilogram", simbol: "kg" },
        is_raw_material: true,
        is_jasa: false,
        status: "active",
    },
    {
        uid: "kaos-m",
        nama: "Kaos Combed 24s Maroon — M",
        barcode: "SKU-MRN-M",
        harga: 50000,
        harga_jual: 50000,
        harga_beli: 30208,
        harga_beli_avg: 30208,
        stok: 0,
        satuan: "pcs",
        unit: { uid: "u-pcs", nama: "Pcs", simbol: "pcs" },
        is_raw_material: false,
        is_jasa: false,
        status: "active",
    },
    {
        uid: "kaos-l",
        nama: "Kaos Combed 24s Maroon — L",
        barcode: "SKU-MRN-L",
        harga: 50000,
        harga_jual: 50000,
        harga_beli: 30208,
        harga_beli_avg: 30208,
        stok: 0,
        satuan: "pcs",
        unit: { uid: "u-pcs", nama: "Pcs", simbol: "pcs" },
        is_raw_material: false,
        is_jasa: false,
        status: "active",
    },
    {
        uid: "pos-grosir-1",
        nama: "Air Mineral Dus 600ml",
        barcode: "POS-GRS-01",
        harga: 50000,
        harga_jual: 50000,
        harga_beli: 35000,
        harga_beli_avg: 35000,
        is_grosir: true,
        harga_grosir: 42000,
        min_qty_grosir: 5,
        stok: 25,
        satuan: "dus",
        unit: { uid: "u-dus", nama: "Dus", simbol: "dus" },
        is_raw_material: false,
        is_jasa: false,
        status: "active",
        batches: [
            {
                batch_uid: "b-1",
                batch_number: "BTH-20261201-AAA1",
                current_stock: 10,
                qty_batch: 10,
                expired_date: "2027-01-15",
                tanggal_terima: "2026-11-01",
            },
            {
                batch_uid: "b-2",
                batch_number: "BTH-20270601-BBB2",
                current_stock: 15,
                qty_batch: 15,
                expired_date: "2027-06-30",
                tanggal_terima: "2026-12-01",
            },
        ],
    },
    {
        uid: "pos-jasa-1",
        nama: "Jasa Bungkus Kado",
        barcode: "POS-JASA-01",
        harga: 15000,
        harga_jual: 15000,
        harga_beli: 0,
        harga_beli_avg: 0,
        stok: 0,
        satuan: "jasa",
        unit: { uid: "u-jasa", nama: "Jasa", simbol: "jasa" },
        is_raw_material: false,
        is_jasa: true,
        status: "active",
    },
    {
        uid: "pos-empty-1",
        nama: "Snack Stok Kosong",
        barcode: "POS-EMPTY-01",
        harga: 12000,
        harga_jual: 12000,
        harga_beli: 8000,
        harga_beli_avg: 8000,
        stok: 0,
        satuan: "pcs",
        unit: { uid: "u-pcs", nama: "Pcs", simbol: "pcs" },
        is_raw_material: false,
        is_jasa: false,
        status: "active",
    },
    {
        uid: "pos-inactive-1",
        nama: "Produk Nonaktif",
        barcode: "POS-INACT-01",
        harga: 10000,
        harga_jual: 10000,
        harga_beli: 7000,
        harga_beli_avg: 7000,
        stok: 5,
        satuan: "pcs",
        unit: { uid: "u-pcs", nama: "Pcs", simbol: "pcs" },
        is_raw_material: false,
        is_jasa: false,
        status: "inactive",
    },
    {
        uid: "prod-archived-1",
        nama: "Produk Arsip Lama",
        barcode: "ARCH-OLD-01",
        archived_barcode: "ARCH-OLD-01",
        harga: 25000,
        harga_jual: 25000,
        harga_beli: 15000,
        harga_beli_avg: 15000,
        margin: 66.67,
        stok: 4,
        satuan: "pcs",
        unit_uid: "u-pcs",
        unit: { uid: "u-pcs", nama: "Pcs", simbol: "pcs" },
        is_raw_material: false,
        is_jasa: false,
        is_grosir: false,
        status: "archived",
    },
    {
        uid: "prod-pct-500",
        nama: "Paracetamol 500mg",
        barcode: "MED-PCT-500",
        harga: 1000,
        harga_jual: 1000,
        harga_beli: 600,
        harga_beli_avg: 600,
        margin: 66.67,
        stok: 200,
        satuan: "tab",
        unit_uid: "u-pcs",
        unit: { uid: "u-pcs", nama: "Tablet", simbol: "tab" },
        is_raw_material: false,
        is_jasa: false,
        is_grosir: false,
        status: "active",
        batches: [
            {
                uid: "b-pct-near",
                batch_uid: "b-pct-near",
                batch_number: "B-PCT-NEAR",
                expired_date: new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10),
                initial_stock: 50,
                current_stock: 40,
                buy_price: 550,
                status: "active",
            },
            {
                uid: "b-pct-safe",
                batch_uid: "b-pct-safe",
                batch_number: "B-PCT-SAFE",
                expired_date: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
                initial_stock: 200,
                current_stock: 160,
                buy_price: 600,
                status: "active",
            },
        ],
    },
    {
        uid: "prod-ctm-4",
        nama: "CTM 4mg",
        barcode: "MED-CTM-4",
        harga: 500,
        harga_jual: 500,
        harga_beli: 250,
        harga_beli_avg: 250,
        margin: 100,
        stok: 150,
        satuan: "tab",
        unit_uid: "u-pcs",
        unit: { uid: "u-pcs", nama: "Tablet", simbol: "tab" },
        is_raw_material: false,
        is_jasa: false,
        is_grosir: false,
        status: "active",
    },
];

export const BASE_CATEGORIES = [
    { uid: "cat-minuman", nama: "Minuman", deskripsi: "Kategori minuman" },
    { uid: "cat-jasa", nama: "Jasa Layanan", deskripsi: "Layanan toko" },
    { uid: "cat-konveksi", nama: "Konveksi", deskripsi: "Produk konveksi" },
];

export const BASE_BRANDS = [
    { uid: "brand-aqua", nama: "Aqua", deskripsi: "Brand air mineral" },
    { uid: "brand-miset", nama: "Miset", deskripsi: "Brand internal" },
];

export const BASE_UNITS = [
    { uid: "u-pcs", nama: "Pieces", simbol: "pcs", tipe: "kuantitas", deskripsi: "Satuan buah" },
    { uid: "u-dus", nama: "Dus", simbol: "dus", tipe: "kuantitas", deskripsi: "Satuan kardus" },
    { uid: "u-kg", nama: "Kilogram", simbol: "kg", tipe: "berat", deskripsi: "Satuan berat" },
    { uid: "u-jasa", nama: "Jasa", simbol: "jasa", tipe: "lainnya", deskripsi: "Satuan layanan" },
];

export const BASE_SUPPLIERS = [
    {
        uid: "sup-1",
        nama: "Supplier Kain Bandung",
        email: "kain@bandung.test",
        nomor_telepon: "022-5551234",
        alamat: "Jl. Cihampelas No. 10, Bandung",
    },
];

export const BASE_SUPPLIER_SALES = [
    {
        uid: "ss-1",
        supplier_uid: "sup-1",
        supplier: { uid: "sup-1", nama: "Supplier Kain Bandung" },
        nama: "Andi Wijaya",
        keterangan: "Area Jawa Barat",
        status: "active",
        items: [],
    },
];

export const BASE_MEMBERS = [
    {
        uid: "mem-1",
        kode: "MBR-001",
        nama: "Budi Santoso",
        telepon: "081234567890",
        email: "budi@test.id",
        poin: 120,
        hutang: 50000,
        status: "active",
    },
    {
        uid: "mem-2",
        kode: "MBR-002",
        nama: "Siti Aminah",
        telepon: "081298765432",
        email: "siti@test.id",
        poin: 50,
        hutang: 0,
        status: "active",
    },
];

export const CASH_ACCOUNTS = [
    {
        uid: "cash-main",
        nama: "Kas Utama",
        tipe: "cash",
        saldo: 12500000,
        is_active: true,
    },
    {
        uid: "cash-register",
        nama: "Laci Kasir POS",
        tipe: "register",
        saldo: 500000,
        is_active: true,
    },
];

export const EXPENSE_CATEGORIES = [
    {
        uid: "cat-sablon",
        nama: "Biaya Sablon",
        is_recurring: false,
        chart_of_account_uid: "coa-sablon",
        coa: { uid: "coa-sablon", kode: "5-2100", nama: "Beban Produksi Sablon" },
    },
    {
        uid: "cat-packing",
        nama: "Upah Packing",
        is_recurring: false,
        chart_of_account_uid: "coa-packing",
        coa: { uid: "coa-packing", kode: "5-2200", nama: "Beban Packing" },
    },
    {
        uid: "cat-listrik",
        nama: "Listrik Bulanan",
        is_recurring: true,
        chart_of_account_uid: "coa-listrik",
        coa: { uid: "coa-listrik", kode: "5-1100", nama: "Beban Listrik" },
    },
];

export const PRICING_EXPENSE_POOL = [
    {
        expense_category_uid: "cat-sablon",
        nama: "Biaya Sablon",
        keterangan: "Ongkos sablon per batch",
        is_recurring: false,
        coa: { uid: "coa-sablon", kode: "5-2100", nama: "Beban Produksi Sablon" },
        amount_window: 5220000,
        catatan: null,
    },
    {
        expense_category_uid: "cat-packing",
        nama: "Upah Packing",
        keterangan: "Biaya tenaga packing",
        is_recurring: false,
        coa: { uid: "coa-packing", kode: "5-2200", nama: "Beban Packing" },
        amount_window: 2200000,
        catatan: null,
    },
    {
        expense_category_uid: "cat-listrik",
        nama: "Listrik Bulanan",
        keterangan: "Tagihan listrik toko & workshop",
        is_recurring: true,
        coa: { uid: "coa-listrik", kode: "5-1100", nama: "Beban Listrik" },
        amount_window: 3200000,
        catatan: null,
    },
    {
        expense_category_uid: "cat-kemasan",
        nama: "Kemasan & Label Non-Stok",
        keterangan: "Label harga dan plastik kemasan",
        is_recurring: false,
        coa: { uid: "coa-kemasan", kode: "5-1300", nama: "Beban Kemasan" },
        amount_window: 1200000,
        catatan: null,
    },
];

function buildDefaultLicenseStatus() {
    return {
        has_license: true,
        license_key: "POS-E2E-TEST-2026",
        instance_name: "Miset Konveksi E2E",
        domain_instance: "localhost:3100",
        status: "active",
        can_operate: true,
        is_grace_period: false,
        business_type: "confectionery",
        active_addons: [
            "production",
            "purchasing",
            "expenses",
            "consignment",
            "multi_store",
            "accounting",
            "reports",
            "members",
            "stock_opname",
            "debts",
            "assets",
        ],
        expires_at: "2099-12-31T00:00:00Z",
        days_remaining: 365,
        grace_days_remaining: 0,
        subscription_type: "annual",
        last_synced_at: new Date().toISOString(),
    };
}

function buildDefaultSettings(appName = "Miset Konveksi") {
    return [
        { uid: "s-1", key: "app_name", value: appName, label: "Nama", description: "", group_name: "general", value_type: "string" },
        { uid: "s-2", key: "app_address", value: "Jl. Pusat No. 1", label: "Alamat", description: "", group_name: "general", value_type: "string" },
        { uid: "s-3", key: "app_phone", value: "021-111111", label: "Telepon", description: "", group_name: "general", value_type: "string" },
        { uid: "s-4", key: "app_logo_url", value: null, label: "Logo", description: "", group_name: "general", value_type: "string" },
        { uid: "s-5", key: "tax_rate_ppn", value: "0", label: "PPN", description: "", group_name: "finance", value_type: "number" },
        { uid: "s-6", key: "point_rate", value: "1000", label: "Poin", description: "", group_name: "finance", value_type: "number" },
        { uid: "s-7", key: "hpp_adjustment_method", value: "average", label: "HPP", description: "", group_name: "inventory", value_type: "string" },
        { uid: "s-8", key: "branch_can_create_product", value: "false", label: "Buat Produk", description: "", group_name: "branch_policy", value_type: "boolean" },
        { uid: "s-9", key: "branch_can_edit_product_price", value: "false", label: "Edit Harga", description: "", group_name: "branch_policy", value_type: "boolean" },
        { uid: "s-10", key: "branch_can_edit_master_data", value: "false", label: "Edit Master", description: "", group_name: "branch_policy", value_type: "boolean" },
        { uid: "s-11", key: "branch_can_manual_stock_adjustment", value: "false", label: "Penyesuaian Manual", description: "", group_name: "branch_policy", value_type: "boolean" },
        { uid: "s-12", key: "branch_can_stock_opname", value: "false", label: "Stok Opname", description: "", group_name: "branch_policy", value_type: "boolean" },
        { uid: "s-13", key: "branch_can_direct_purchase", value: "false", label: "Pembelian Langsung", description: "", group_name: "branch_policy", value_type: "boolean" },
        { uid: "s-14", key: "branch_can_transfer_to_other_branch", value: "false", label: "Transfer Antar Cabang", description: "", group_name: "branch_policy", value_type: "boolean" },
        { uid: "s-15", key: "branch_can_apply_manual_discount", value: "false", label: "Diskon Manual", description: "", group_name: "branch_policy", value_type: "boolean" },
    ];
}

function buildInitialPricingState() {
    const pricingMappings = {
        "cat-sablon": "direct_batch_cost",
        "cat-packing": "direct_batch_cost",
        "cat-listrik": null,
        "cat-kemasan": null,
    };
    const nowIso = new Date().toISOString();
    const pastIso = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString();

    const makeSnap = (uid, prodUid, status, lookback, overhead, fullCost, recPrice, action, warnings) => ({
        uid,
        store_uid: STORE_HQ.uid,
        product_uid: prodUid,
        lookback_days: lookback,
        window_start: "2026-11-18",
        window_end: "2026-12-18",
        margin_mode: "preserve_net_margin",
        total_store_production_qty: lookback === 90 ? 2400 : 900,
        product_production_qty: 320,
        raw_material_hpp: 30208,
        direct_production_cost_per_unit: 5800,
        general_overhead_per_unit: overhead,
        full_cost_per_unit: fullCost,
        previous_raw_material_hpp: 29057,
        previous_full_cost_per_unit: 41257,
        current_selling_price: 50000,
        master_margin_percent: 45,
        actual_net_margin_percent: 13.62,
        target_margin_percent: 21.19,
        rounding_step: 500,
        min_change_threshold: 1000,
        raw_recommended_price: recPrice,
        recommended_selling_price: recPrice,
        applied_selling_price: status === "applied" ? recPrice : null,
        price_delta: recPrice - 50000,
        price_delta_percent: Number((((recPrice - 50000) / 50000) * 100).toFixed(2)),
        action_suggestion: action,
        status,
        warnings_json: warnings,
        breakdown_json: {
            raw_material_hpp_base: 30208,
            raw_material_extra_per_unit: 0,
            raw_material_extra_categories: [],
            direct_batch_total_allocated: 1856000,
            direct_batch_categories: [
                { expense_category_uid: "cat-sablon", nama: "Biaya Sablon", allocated_total: 1280000, per_unit: 4000 },
                { expense_category_uid: "cat-packing", nama: "Upah Packing", allocated_total: 576000, per_unit: 1800 },
            ],
            direct_batches: [
                { production_uid: "prd-sample-1", nomor_produksi: "PRD-20261215-001", product_good_qty: 320, batch_good_qty: 400, allocated_direct_cost: 1856000 },
            ],
            monthly_overhead_total: lookback === 90 ? 14880000 : 7200000,
            monthly_overhead_categories: pricingMappings["cat-listrik"] === "monthly_overhead"
                ? [{ expense_category_uid: "cat-listrik", nama: "Listrik Bulanan", amount_window: 3200000 }]
                : [],
            presets: { exact: Math.round(fullCost * 1.2119), round_500: recPrice, round_1000: Math.round((fullCost * 1.2119) / 1000) * 1000 },
            deltas_vs_previous: { raw_material_hpp_delta: 1151, full_cost_delta: fullCost - 41257 },
        },
        calculated_at: nowIso,
        expires_at: null,
        applied_at: null,
        calculated_by: { uid: USERS.owner_admin.uid, name: USERS.owner_admin.name },
        applied_by: null,
    });

    const pricingSnapshots = {
        "kaos-m": makeSnap(
            "rec-m-1",
            "kaos-m",
            "calculated",
            30,
            8000,
            44008,
            53500,
            "increase",
            [
                {
                    code: "abnormal_overhead_spike",
                    severity: "warning",
                    message: "Biaya operasional bulanan per unit pada periode 30 hari lebih tinggi dari rata-rata 90 hari karena volume produksi turun.",
                    overhead_90d_per_unit: 6200,
                },
            ],
        ),
        "kaos-l": makeSnap(
            "rec-l-1",
            "kaos-l",
            "calculated",
            30,
            8000,
            44008,
            53500,
            "increase",
            [],
        ),
    };

    const pricingHistory = {
        "kaos-m": [
            { ...makeSnap("rec-m-0", "kaos-m", "superseded", 30, 7000, 41257, 50000, "stable", []), calculated_at: pastIso },
            pricingSnapshots["kaos-m"],
        ],
        "kaos-l": [pricingSnapshots["kaos-l"]],
    };

    const productPriceLogs = {
        "kaos-m": [
            {
                uid: "plog-1",
                product_uid: "kaos-m",
                store_uid: STORE_HQ.uid,
                store: { uid: STORE_HQ.uid, nama: STORE_HQ.nama },
                harga_beli_lama: 29057,
                harga_beli_baru: 30208,
                harga_beli_avg_lama: 29057,
                harga_beli_avg_baru: 30208,
                harga_jual_lama: 48000,
                harga_jual_baru: 50000,
                sumber: "production",
                referensi_uid: "prd-sample-1",
                catatan: "Update HPP batch produksi",
                user: { uid: USERS.owner_admin.uid, name: USERS.owner_admin.name },
                created_at: pastIso,
            },
        ],
        "kaos-l": [],
    };

    return { pricingMappings, pricingSnapshots, pricingHistory, productPriceLogs };
}

function buildInitialWave4State() {
    const supplier = structuredClone(BASE_SUPPLIERS[0]);
    const prod = structuredClone(BASE_PRODUCTS[4]); // pos-grosir-1 (Air Mineral Dus 600ml, harga_beli 35000, harga_jual 50000, stok 25)
    const now = "2026-12-30T08:00:00.000Z";
    return {
        purchaseOrders: [
            {
                uid: "po-1",
                nomor_po: "PO-202612-001",
                supplier_uid: supplier.uid,
                supplier,
                tanggal_po: now,
                status: "ordered",
                nilai_estimasi: 350000,
                catatan: "PO Awal Seed",
                created_at: now,
                updated_at: now,
                items: [
                    {
                        uid: "poi-1",
                        product_uid: prod.uid,
                        product: prod,
                        kuantitas: 10,
                        kuantitas_diterima: 0,
                        harga_estimasi: 35000,
                    },
                ],
            },
        ],
        receivings: [
            {
                uid: "rec-1",
                nomor_penerimaan: "RCV-202612-001",
                purchase_order_uid: null,
                supplier_uid: supplier.uid,
                supplier_relationship: supplier,
                supplier: supplier.nama,
                nomor_faktur: "INV-SEED-001",
                nilai_faktur: 350000,
                total_dibayar: 0,
                sisa_hutang: 350000,
                status: "completed",
                status_pembayaran: "unpaid",
                metode_transaksi: "credit",
                cash_account_uid: null,
                nominal_bayar: 0,
                tanggal_terima: now,
                catatan: "Penerimaan Kredit Awal",
                created_at: now,
                updated_at: now,
                items: [
                    {
                        uid: "reci-1",
                        product_uid: prod.uid,
                        product: prod,
                        kuantitas: 10,
                        harga_beli: 35000,
                        subtotal: 350000,
                    },
                ],
            },
        ],
        purchasePayments: [],
        purchaseReturns: [],
        opnames: [
            {
                uid: "opn-completed-1",
                nomor_opname: "OPN-202612-001",
                status: "completed",
                catatan: "Opname Selesai Awal",
                items_count: 1,
                created_at: now,
                updated_at: now,
                user: { name: "Miset Owner" },
            },
        ],
        opnameItems: {
            "opn-completed-1": [
                {
                    uid: "opni-1",
                    product_uid: prod.uid,
                    product: prod,
                    nama: prod.nama,
                    barcode: prod.barcode,
                    stok_sistem: 25,
                    stok_fisik: 25,
                    selisih: 0,
                    alasan: null,
                },
            ],
        },
        stockMovements: [
            {
                uid: "mv-1",
                product_uid: prod.uid,
                product: { uid: prod.uid, nama: prod.nama, barcode: prod.barcode },
                tipe: "receive",
                kuantitas: 10,
                stok_sebelum: 15,
                stok_sesudah: 25,
                alasan: "Penerimaan RCV-202612-001",
                user: { name: "Miset Owner" },
                created_at: now,
            },
        ],
        requestTransfers: [],
        stockTransfers: [],
        wave4Counter: 10,
    };
}

function buildInitialWave5State() {
    const supplier = structuredClone(BASE_SUPPLIERS[0]);
    const prod = structuredClone(BASE_PRODUCTS[4]); // pos-grosir-1
    const now = "2026-12-30T08:00:00.000Z";
    const todayDate = new Date().toISOString().slice(0, 10);

    const cashAccounts = [
        ...structuredClone(CASH_ACCOUNTS),
        {
            uid: "cash-bank",
            nama: "Bank BCA Operasional",
            tipe: "bank",
            nomor_rekening: "1234567890",
            saldo: 8000000,
            is_active: true,
        },
    ];

    const cashFlow = [
        {
            uid: "cf-rmt-seed-1",
            cash_account_uid: "cash-main",
            cash_account: structuredClone(cashAccounts[0]),
            amount: 150000,
            tipe: "debit",
            kategori: "Setoran Konsinyasi Cabang",
            catatan: "Setoran cabang ke pusat",
            store_remittance_uid: "rmt-seed-1",
            created_at: now,
            user: { uid: USERS.owner_admin.uid, name: USERS.owner_admin.name },
        },
        {
            uid: "cf-seed-2",
            cash_account_uid: "cash-bank",
            cash_account: structuredClone(cashAccounts[2]),
            amount: 250000,
            tipe: "credit",
            kategori: "Operasional",
            catatan: "Beli ATK toko",
            created_at: now,
            user: { uid: USERS.owner_admin.uid, name: USERS.owner_admin.name },
        },
    ];

    const expenseCategories = [
        ...structuredClone(EXPENSE_CATEGORIES).map((c) =>
            c.uid === "cat-listrik" ? { ...c, hari_jatuh_tempo: 15 } : c
        ),
        {
            uid: "cat-sewa",
            nama: "Sewa Ruko",
            keterangan: "Biaya sewa bulanan",
            is_recurring: true,
            hari_jatuh_tempo: 28,
            chart_of_account_uid: "coa-sewa",
            coa: { uid: "coa-sewa", kode: "5-1200", nama: "Beban Sewa" },
        },
    ];

    const expenses = [
        {
            uid: "exp-1",
            nomor_pengeluaran: "EXP-202612-001",
            expense_category_uid: "cat-sablon",
            cash_account_uid: "cash-main",
            nama: "Sablon Batch Awal",
            amount: 250000,
            catatan: "Seed pengeluaran awal",
            tanggal: todayDate,
            status: "active",
            created_at: now,
            category: structuredClone(expenseCategories[0]),
            cash_account: structuredClone(cashAccounts[0]),
            user: { uid: USERS.owner_admin.uid, name: USERS.owner_admin.name },
        },
    ];

    const debtMember = {
        uid: "m-debt-1",
        kode: "MBR-DEBT-01",
        nama: "Dewi Hutang",
        telepon: "081300001111",
        email: "dewi@test.id",
        poin: 10,
        hutang: 150000,
        status: "active",
    };

    const memberPayments = [
        {
            uid: "mpay-1",
            member_uid: "m-debt-1",
            nomor_pembayaran: "MPAY-001",
            jumlah_bayar: 50000,
            metode_pembayaran: "cash",
            cash_received: 50000,
            kembalian: 0,
            jenis_kartu: null,
            nomor_kartu_akhir: null,
            referensi_edc: null,
            hutang_sebelum: 200000,
            hutang_sesudah: 150000,
            tanggal_bayar: todayDate,
            catatan: "Cicilan pertama",
            catatan_void: null,
            status: "completed",
            created_at: now,
            user: { uid: USERS.owner_admin.uid, name: USERS.owner_admin.name },
            cash_account: { uid: "cash-main", nama: "Kas Utama", tipe: "cash" },
            member: structuredClone(debtMember),
        },
    ];

    const consignments = [
        {
            uid: "cns-1",
            store_uid: STORE_HQ.uid,
            user_uid: USERS.owner_admin.uid,
            nomor_konsinyasi: "CNS-202612-001",
            supplier_uid: supplier.uid,
            supplier: supplier.nama,
            supplier_relationship: supplier,
            tanggal_terima: todayDate,
            tanggal_jatuh_tempo: "2027-01-15",
            catatan: "Titipan seed awal",
            status: "completed",
            created_at: now,
            updated_at: now,
            sisa_hutang: 120000,
            sisa_titipan: 4,
            user: { uid: USERS.owner_admin.uid, nama: USERS.owner_admin.name },
            items: [
                {
                    uid: "cnsi-1",
                    consignment_receiving_uid: "cns-1",
                    product_uid: prod.uid,
                    kuantitas: 4,
                    harga_beli: 30000,
                    qty_terjual: 4,
                    qty_diretur: 0,
                    sisa: 0,
                    product: prod,
                },
            ],
            payments: [],
        },
    ];

    const unsettledRemittanceItems = [
        {
            uid: "rmt-item-1",
            sale_uid: "sale-rmt-1",
            product_uid: prod.uid,
            store_uid: STORE_BRANCH.uid,
            store_remittance_uid: null,
            nama_produk: prod.nama,
            barcode: prod.barcode,
            harga_satuan: 50000,
            kuantitas: 2,
            subtotal: 100000,
            harga_beli: 40000,
            harga_pasok: 40000,
            fee_komisi_toko: 20000,
            harga_beli_cabang: 40000,
            harga_jual_cabang: 50000,
            laba_cabang: 20000,
            wajib_setor: 80000,
            remittance_status: "unsettled",
            created_at: now,
            no_struk: "TRX-CBG-001",
            sale: { uid: "sale-rmt-1", nomor_transaksi: "TRX-CBG-001", created_at: now },
            product: { uid: prod.uid, nama: prod.nama, barcode: prod.barcode, satuan: prod.satuan },
        },
        {
            uid: "rmt-item-2",
            sale_uid: "sale-rmt-2",
            product_uid: prod.uid,
            store_uid: STORE_BRANCH.uid,
            store_remittance_uid: null,
            nama_produk: "Kaos Combed 24s Maroon — M",
            barcode: "SKU-MRN-M",
            harga_satuan: 60000,
            kuantitas: 2,
            subtotal: 120000,
            harga_beli: 50000,
            harga_pasok: 50000,
            fee_komisi_toko: 20000,
            harga_beli_cabang: 50000,
            harga_jual_cabang: 60000,
            laba_cabang: 20000,
            wajib_setor: 100000,
            remittance_status: "unsettled",
            created_at: now,
            no_struk: "TRX-CBG-002",
            sale: { uid: "sale-rmt-2", nomor_transaksi: "TRX-CBG-002", created_at: now },
            product: { uid: "kaos-m", nama: "Kaos Combed 24s Maroon — M", barcode: "SKU-MRN-M", satuan: "pcs" },
        },
    ];

    const consignmentStock = [
        {
            product_uid: prod.uid,
            store_uid: STORE_BRANCH.uid,
            stok: 6,
            harga_beli: 40000,
            harga_jual: 50000,
            harga_beli_cabang: 40000,
            harga_jual_cabang: 50000,
            laba_cabang: 10000,
            is_konsinyasi_internal: true,
            status: "active",
            total_diterima: 10,
            total_terjual: 4,
            total_diretur: 0,
            sisa_stok: 6,
            harga_pasok: 40000,
            komisi_per_unit: 10000,
            total_nilai_pasok: 240000,
            total_potensi_omzet: 300000,
            store_nama: STORE_BRANCH.nama,
            product: { uid: prod.uid, nama: prod.nama, barcode: prod.barcode, satuan: prod.satuan },
            store: { uid: STORE_BRANCH.uid, nama: STORE_BRANCH.nama, is_central: false },
        },
    ];

    return {
        cashAccounts,
        cashFlow,
        expenseCategories,
        expenses,
        debtMembers: [debtMember],
        memberPayments,
        consignments,
        consignmentPayments: [],
        unsettledRemittanceItems,
        storeRemittances: [],
        consignmentStock,
        wave5Counter: 10,
    };
}

function buildInitialWave6State() {
    const now = "2026-12-30T08:00:00.000Z";
    const todayDate = new Date().toISOString().slice(0, 10);

    const coaFlat = [
        { uid: "coa-1000", kode: "1-0000", nama: "Aset", tipe: "asset", saldo_normal: "debit", parent_uid: null, is_active: true, is_postable: false, keterangan: "Induk utama aset" },
        { uid: "coa-1100", kode: "1-1000", nama: "Aset Lancar", tipe: "asset", saldo_normal: "debit", parent_uid: "coa-1000", is_active: true, is_postable: false, keterangan: "Header aset lancar" },
        { uid: "coa-1110", kode: "1-1100", nama: "Kas Utama", tipe: "asset", saldo_normal: "debit", parent_uid: "coa-1100", is_active: true, is_postable: true, keterangan: null },
        { uid: "coa-1210", kode: "1-2100", nama: "Peralatan Toko", tipe: "asset", saldo_normal: "debit", parent_uid: "coa-1000", is_active: true, is_postable: true, keterangan: null },
        { uid: "coa-1290", kode: "1-2190", nama: "Akumulasi Penyusutan Peralatan", tipe: "asset", saldo_normal: "kredit", parent_uid: "coa-1000", is_active: true, is_postable: true, keterangan: null },
        { uid: "coa-2000", kode: "2-1100", nama: "Hutang Usaha", tipe: "liability", saldo_normal: "kredit", parent_uid: null, is_active: true, is_postable: true, keterangan: null },
        { uid: "coa-3000", kode: "3-1000", nama: "Modal Pemilik", tipe: "equity", saldo_normal: "kredit", parent_uid: null, is_active: true, is_postable: true, keterangan: null },
        { uid: "coa-4000", kode: "4-1000", nama: "Pendapatan Penjualan", tipe: "revenue", saldo_normal: "kredit", parent_uid: null, is_active: true, is_postable: true, keterangan: null },
        { uid: "coa-5000", kode: "5-1000", nama: "Beban Operasional", tipe: "expense", saldo_normal: "debit", parent_uid: null, is_active: true, is_postable: true, keterangan: null },
        { uid: "coa-5210", kode: "5-2100", nama: "Beban Penyusutan Peralatan", tipe: "expense", saldo_normal: "debit", parent_uid: null, is_active: true, is_postable: true, keterangan: null },
    ];

    const manualJournals = [
        {
            uid: "mj-draft-1",
            reference_number: "MJ-202612-001",
            transaction_date: todayDate,
            description: "Draft Setoran Modal Awal",
            status: "draft",
            created_by: USERS.owner_admin.uid,
            creator: { uid: USERS.owner_admin.uid, name: USERS.owner_admin.name, username: USERS.owner_admin.username },
            created_at: now,
            updated_at: now,
            lines: [
                { id: "mjl-1", chart_of_account_uid: "coa-1110", description: "Kas masuk", debit: 500000, credit: 0, account: { uid: "coa-1110", kode: "1-1100", nama: "Kas Utama" } },
                { id: "mjl-2", chart_of_account_uid: "coa-3000", description: "Modal pemilik", debit: 0, credit: 500000, account: { uid: "coa-3000", kode: "3-1000", nama: "Modal Pemilik" } },
            ],
        },
        {
            uid: "mj-void-1",
            reference_number: "MJ-VOID-001",
            transaction_date: todayDate,
            description: "Jurnal Dibatalkan Seed",
            status: "voided",
            created_by: USERS.owner_admin.uid,
            creator: { uid: USERS.owner_admin.uid, name: USERS.owner_admin.name, username: USERS.owner_admin.username },
            created_at: now,
            updated_at: now,
            lines: [
                { id: "mjl-3", chart_of_account_uid: "coa-5000", description: "Beban salah", debit: 100000, credit: 0, account: { uid: "coa-5000", kode: "5-1000", nama: "Beban Operasional" } },
                { id: "mjl-4", chart_of_account_uid: "coa-1110", description: "Kas keluar salah", debit: 0, credit: 100000, account: { uid: "coa-1110", kode: "1-1100", nama: "Kas Utama" } },
            ],
        },
    ];

    const coaMappings = [
        { transaction_type: "sale", slot: "cash", chart_of_account_uid: "coa-1110", kode: "1-1100", nama: "Kas Utama" },
        { transaction_type: "sale", slot: "revenue", chart_of_account_uid: "coa-4000", kode: "4-1000", nama: "Pendapatan Penjualan" },
    ];

    const counterpartMappings = [
        {
            uid: "cpm-1",
            coa_uid: "coa-1110",
            counterpart_coa_uid: "coa-3000",
            keterangan: "Setoran modal ke kas",
            coa: coaFlat[2],
            counterpart: coaFlat[6],
        },
    ];

    const parentCategories = [
        { uid: "pcat-1", nama: "Penjualan Ritel", categories_count: 1, categories: [] },
    ];

    const generalLedger = [
        {
            uid: "gl-1",
            transaction_date: `${todayDate}T09:00:00Z`,
            chart_of_account_uid: "coa-1110",
            kode: "1-1100",
            nama: "Kas Utama",
            description: "Penjualan Harian POS",
            reference_type: "sale",
            reference_uid: "sale-1",
            debit: 1500000,
            credit: 0,
            source: "auto",
        },
        {
            uid: "gl-2",
            transaction_date: `${todayDate}T09:00:00Z`,
            chart_of_account_uid: "coa-4000",
            kode: "4-1000",
            nama: "Pendapatan Penjualan",
            description: "Penjualan Harian POS",
            reference_type: "sale",
            reference_uid: "sale-1",
            debit: 0,
            credit: 1500000,
            source: "auto",
        },
    ];

    const unbalancedEntries = [
        {
            uid: "unb-1",
            transaction_date: `${todayDate}T10:00:00Z`,
            chart_of_account_uid: "coa-1110",
            kode: "1-1100",
            nama: "Kas Utama",
            description: "Selisih Impor Saldo Awal",
            reference_type: "manual",
            reference_uid: "imp-1",
            debit: 250000,
            credit: 0,
            source: "manual",
        },
    ];

    const assetCategories = [
        {
            uid: "acat-1",
            kode: "KAT-AST-01",
            nama: "Peralatan Toko",
            keterangan: "Inventaris operasional",
            assets_count: 1,
            coa_asset_uid: "coa-1210",
            coa_akumulasi_penyusutan_uid: "coa-1290",
            coa_beban_penyusutan_uid: "coa-5210",
            coa_asset: coaFlat[3],
            coa_akumulasi_penyusutan: coaFlat[4],
            coa_beban_penyusutan: coaFlat[9],
            quota: { harga_perolehan_tersedia: 10000000, akumulasi_penyusutan_tersedia: 2000000 },
        },
    ];

    const assets = [
        {
            uid: "ast-1",
            nomor_aset: "AST-001",
            kode_aset: "SN-MJ-01",
            nama: "Mesin Jahit High Speed",
            asset_category_uid: "acat-1",
            category: assetCategories[0],
            tanggal_perolehan: "2026-01-15",
            harga_perolehan: 3000000,
            nilai_residu: 500000,
            total_penyusutan: 0,
            nilai_buku: 3000000,
            sumber_perolehan: "kas",
            cash_account_uid: "cash-main",
            cashAccount: structuredClone(CASH_ACCOUNTS[0]),
            status: "aktif",
            can_delete: true,
            catatan: "Unit utama produksi",
            penyusutan: [],
            created_at: now,
        },
    ];

    const activityLogs = [
        {
            uid: "log-1",
            user_uid: USERS.owner_admin.uid,
            action: "update_product",
            model_type: "Product",
            model_uid: "pos-grosir-1",
            description: "Memperbarui harga produk Air Mineral Dus 600ml",
            module: ["products"],
            ip_address: "127.0.0.1",
            user_agent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0",
            properties: {
                old: { nama: "Air Mineral Dus 600ml", harga_jual: 48000, stok: 20 },
                new: { nama: "Air Mineral Dus 600ml", harga_jual: 50000, stok: 25 },
                items: [{ product_name: "Air Mineral Dus 600ml", barcode: "POS-GRS-01", kuantitas: 5, harga_beli: 35000 }],
            },
            created_at: now,
            user: { uid: USERS.owner_admin.uid, name: USERS.owner_admin.name, username: USERS.owner_admin.username },
        },
        {
            uid: "log-2",
            user_uid: USERS.owner_admin.uid,
            action: "login",
            model_type: "User",
            model_uid: USERS.owner_admin.uid,
            description: "Pengguna masuk ke sistem",
            module: ["auth"],
            ip_address: "127.0.0.1",
            user_agent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0",
            properties: { status: "success" },
            created_at: now,
            user: { uid: USERS.owner_admin.uid, name: USERS.owner_admin.name, username: USERS.owner_admin.username },
        },
    ];

    return {
        coaFlat,
        manualJournals,
        coaMappings,
        counterpartMappings,
        parentCategories,
        generalLedger,
        unbalancedEntries,
        backfillStatus: { status: "idle", rows: 0, message: null },
        assetCategories,
        assets,
        activityLogs,
        wave6Counter: 10,
    };
}

function buildInitialWave7State() {
    const nearDate = new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10);
    const safeDate = new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10);
    const pctBatches = [
        {
            uid: "b-pct-near",
            product_uid: "prod-pct-500",
            batch_number: "B-PCT-NEAR",
            expired_date: nearDate,
            initial_stock: 50,
            current_stock: 40,
            buy_price: 550,
            status: "active",
        },
        {
            uid: "b-pct-safe",
            product_uid: "prod-pct-500",
            batch_number: "B-PCT-SAFE",
            expired_date: safeDate,
            initial_stock: 200,
            current_stock: 160,
            buy_price: 600,
            status: "active",
        },
    ];

    return {
        pharmacyBatches: {
            "prod-pct-500": pctBatches,
        },
        pharmacyUnits: {
            "prod-pct-500": [
                {
                    uid: "unit-conv-pct-strip",
                    product_uid: "prod-pct-500",
                    unit_name: "Strip",
                    multiplier: 10,
                    selling_price: 8000,
                    base_unit: "tab",
                    is_active: true,
                },
            ],
        },
        pharmacyTemplates: [
            {
                uid: "tmpl-puyer-1",
                nama_racikan: "Puyer Demam Anak",
                jenis_racikan: "puyer",
                aturan_pakai: "3x1 bungkus sesudah makan",
                tuslah_fee: 2000,
                embalase_fee: 1000,
                ingredients: [
                    {
                        uid: "tmpl-ing-1",
                        product_uid: "prod-pct-500",
                        nama_produk: "Paracetamol 500mg",
                        kuantitas: 0.5,
                        dosis: "0.5 tab/kemasan",
                        product: {
                            uid: "prod-pct-500",
                            nama: "Paracetamol 500mg",
                            satuan: "tab",
                            harga: 1000,
                            harga_jual: 1000,
                            stok: 200,
                            batches: pctBatches,
                        },
                    },
                ],
                created_at: "2026-12-30T08:00:00.000Z",
            },
        ],
        pharmacyHistory: [
            {
                uid: "hist-rx-seed-1",
                nama_racikan: "Puyer Flu Dewasa",
                jenis_racikan: "puyer",
                jumlah_kemasan: 10,
                aturan_pakai: "3x1 bungkus sesudah makan",
                tuslah_fee: 2000,
                embalase_fee: 1000,
                total_harga: 10500,
                created_at: "2026-12-30T07:30:00.000Z",
                sale: {
                    uid: "trx-rx-seed-1",
                    nomor_transaksi: "TRX-RX-0001",
                    created_at: "2026-12-30T07:30:00.000Z",
                    user: { name: "Miset Owner" },
                },
                ingredients: [
                    {
                        product_uid: "prod-pct-500",
                        nama_produk: "Paracetamol 500mg",
                        kuantitas: 5,
                        dosis_per_kemasan: "0.5 tab/kemasan",
                        harga_satuan: 1000,
                        subtotal: 5000,
                        satuan: "tab",
                    },
                ],
            },
        ],
        wave7Counter: 1,
    };
}

export const state = {
    licenseStatus: buildDefaultLicenseStatus(),
    licenseNetworkFail: false,
    storesList: [structuredClone(STORE_HQ), structuredClone(STORE_BRANCH)],
    usersList: Object.values(USERS).map((u) => structuredClone(u)),
    settingsByStore: {
        default: buildDefaultSettings("Miset Konveksi"),
        [STORE_HQ.uid]: buildDefaultSettings("Miset Konveksi"),
        [STORE_BRANCH.uid]: buildDefaultSettings("Miset Cabang Timur"),
    },
    products: structuredClone(BASE_PRODUCTS),
    categories: structuredClone(BASE_CATEGORIES),
    brands: structuredClone(BASE_BRANDS),
    units: structuredClone(BASE_UNITS),
    suppliers: structuredClone(BASE_SUPPLIERS),
    supplierSales: structuredClone(BASE_SUPPLIER_SALES),
    productStores: {},
    members: structuredClone(BASE_MEMBERS),
    cashDrawerSessions: [],
    activeDrawerSessionUid: null,
    transactions: [],
    trxCounter: 1,
    drawerCounter: 1,
    productions: [],
    prodCounter: 1,
    ...buildInitialPricingState(),
    ...buildInitialWave4State(),
    ...buildInitialWave5State(),
    ...buildInitialWave6State(),
    ...buildInitialWave7State(),
};

export function resetState() {
    state.licenseStatus = buildDefaultLicenseStatus();
    state.licenseNetworkFail = false;
    state.storesList = [structuredClone(STORE_HQ), structuredClone(STORE_BRANCH)];
    state.usersList = Object.values(USERS).map((u) => structuredClone(u));
    state.settingsByStore = {
        default: buildDefaultSettings("Miset Konveksi"),
        [STORE_HQ.uid]: buildDefaultSettings("Miset Konveksi"),
        [STORE_BRANCH.uid]: buildDefaultSettings("Miset Cabang Timur"),
    };
    state.products = structuredClone(BASE_PRODUCTS);
    state.categories = structuredClone(BASE_CATEGORIES);
    state.brands = structuredClone(BASE_BRANDS);
    state.units = structuredClone(BASE_UNITS);
    state.suppliers = structuredClone(BASE_SUPPLIERS);
    state.supplierSales = structuredClone(BASE_SUPPLIER_SALES);
    state.productStores = {};
    state.members = structuredClone(BASE_MEMBERS);
    state.cashDrawerSessions = [];
    state.activeDrawerSessionUid = null;
    state.transactions = [];
    state.trxCounter = 1;
    state.drawerCounter = 1;
    state.productions = [];
    state.prodCounter = 1;
    const pricing = buildInitialPricingState();
    state.pricingMappings = pricing.pricingMappings;
    state.pricingSnapshots = pricing.pricingSnapshots;
    state.pricingHistory = pricing.pricingHistory;
    state.productPriceLogs = pricing.productPriceLogs;
    const w4 = buildInitialWave4State();
    state.purchaseOrders = w4.purchaseOrders;
    state.receivings = w4.receivings;
    state.purchasePayments = w4.purchasePayments;
    state.purchaseReturns = w4.purchaseReturns;
    state.opnames = w4.opnames;
    state.opnameItems = w4.opnameItems;
    state.stockMovements = w4.stockMovements;
    state.requestTransfers = w4.requestTransfers;
    state.stockTransfers = w4.stockTransfers;
    state.wave4Counter = w4.wave4Counter;
    const w5 = buildInitialWave5State();
    state.cashAccounts = w5.cashAccounts;
    state.cashFlow = w5.cashFlow;
    state.expenseCategories = w5.expenseCategories;
    state.expenses = w5.expenses;
    state.debtMembers = w5.debtMembers;
    state.memberPayments = w5.memberPayments;
    state.consignments = w5.consignments;
    state.consignmentPayments = w5.consignmentPayments;
    state.unsettledRemittanceItems = w5.unsettledRemittanceItems;
    state.storeRemittances = w5.storeRemittances;
    state.consignmentStock = w5.consignmentStock;
    state.wave5Counter = w5.wave5Counter;
    const w6 = buildInitialWave6State();
    state.coaFlat = w6.coaFlat;
    state.manualJournals = w6.manualJournals;
    state.coaMappings = w6.coaMappings;
    state.counterpartMappings = w6.counterpartMappings;
    state.parentCategories = w6.parentCategories;
    state.generalLedger = w6.generalLedger;
    state.unbalancedEntries = w6.unbalancedEntries;
    state.backfillStatus = w6.backfillStatus;
    state.assetCategories = w6.assetCategories;
    state.assets = w6.assets;
    state.activityLogs = w6.activityLogs;
    state.wave6Counter = w6.wave6Counter;
    const w7 = buildInitialWave7State();
    state.pharmacyBatches = w7.pharmacyBatches;
    state.pharmacyUnits = w7.pharmacyUnits;
    state.pharmacyTemplates = w7.pharmacyTemplates;
    state.pharmacyHistory = w7.pharmacyHistory;
    state.wave7Counter = w7.wave7Counter;
}

export function setState(patch) {
    if (!patch || typeof patch !== "object") return;
    if (patch.licenseStatus) {
        state.licenseStatus = {
            ...state.licenseStatus,
            ...patch.licenseStatus,
        };
    }
    if (typeof patch.licenseNetworkFail === "boolean") {
        state.licenseNetworkFail = patch.licenseNetworkFail;
    }
    if (Array.isArray(patch.storesList)) {
        state.storesList = structuredClone(patch.storesList);
    }
    if (Array.isArray(patch.usersList)) {
        state.usersList = structuredClone(patch.usersList);
    }
    if (Array.isArray(patch.members)) {
        state.members = structuredClone(patch.members);
    }
    if (Array.isArray(patch.cashDrawerSessions)) {
        state.cashDrawerSessions = structuredClone(patch.cashDrawerSessions);
    }
    if (patch.activeDrawerSessionUid !== undefined) {
        state.activeDrawerSessionUid = patch.activeDrawerSessionUid;
    }
    if (Array.isArray(patch.transactions)) {
        state.transactions = structuredClone(patch.transactions);
    }
    if (patch.settings && typeof patch.settings === "object") {
        const targetStore = patch.storeUid || "default";
        const currentList = state.settingsByStore[targetStore] || buildDefaultSettings();
        const map = new Map(currentList.map((s) => [s.key, s]));
        for (const [key, value] of Object.entries(patch.settings)) {
            const existing = map.get(key);
            if (existing) {
                existing.value = String(value);
            } else {
                map.set(key, {
                    uid: `s-custom-${key}`,
                    key,
                    value: String(value),
                    label: key,
                    description: "",
                    group_name: "branch_policy",
                    value_type: "string",
                });
            }
        }
        state.settingsByStore[targetStore] = Array.from(map.values());
        if (targetStore === "default") {
            for (const s of state.storesList) {
                state.settingsByStore[s.uid] = structuredClone(state.settingsByStore.default);
            }
        }
    }
}

export function getAuthUser(req) {
    const auth = req.headers.authorization || "";
    const token = auth.replace(/^Bearer\s+/i, "");
    if (token.startsWith("token-")) {
        const username = token.slice("token-".length);
        if (USERS[username]) return USERS[username];
    }
    return USERS.owner_admin;
}

export function buildCostMappingBoard(lookbackDays = 30) {
    const layerDefs = [
        { key: "direct_batch_cost", order: 1, name: "Biaya Proses per Batch", primary_source: "batch", description: "Biaya langsung pada tiap batch produksi", safety_note: null },
        { key: "monthly_overhead", order: 2, name: "Biaya Operasional Bulanan", primary_source: "overhead", description: "Listrik, sewa, dan biaya rutin toko", safety_note: null },
        { key: "raw_material_hpp", order: 3, name: "Tambahan Bahan Penunjang Non-Stok", primary_source: "raw_material", description: "Bahan penunjang di luar stok gudang", safety_note: "Jangan masukkan bahan baku stok gudang." },
    ];
    const multiplier = lookbackDays === 90 ? 3 : lookbackDays === 60 ? 2 : 1;
    const allChips = PRICING_EXPENSE_POOL.map((c) => ({
        ...c,
        amount_window: c.amount_window * multiplier,
        cost_component: state.pricingMappings[c.expense_category_uid] ?? null,
    }));
    const components = layerDefs.map((def) => {
        const cats = allChips.filter((c) => c.cost_component === def.key);
        return {
            ...def,
            categories_count: cats.length,
            amount_window: cats.reduce((s, c) => s + c.amount_window, 0),
            categories: cats,
        };
    });
    const unassigned = allChips.filter((c) => !c.cost_component);
    const assignedCount = allChips.length - unassigned.length;
    const assignedTotal = allChips.filter((c) => c.cost_component).reduce((s, c) => s + c.amount_window, 0);
    const unassignedTotal = unassigned.reduce((s, c) => s + c.amount_window, 0);

    return {
        lookback_days: lookbackDays,
        window_start: "2026-11-18",
        window_end: "2026-12-18",
        summary: {
            total_layers: 3,
            total_categories: allChips.length,
            assigned_count: assignedCount,
            unassigned_count: unassigned.length,
            progress_percent: Math.round((assignedCount / allChips.length) * 100),
            assigned_window_total: assignedTotal,
            unassigned_window_total: unassignedTotal,
        },
        components,
        unassigned_categories: unassigned,
    };
}
