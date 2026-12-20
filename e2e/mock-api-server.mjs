import http from "node:http";

const PORT = 18085;

const STORE = {
    uid: "store-1",
    nama: "Miset Konveksi",
    kode: "MSK-01",
    is_central: true,
    status: "active",
};

const USERS = {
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
        ],
        store_uid: "store-1",
        stores: [STORE],
    },
    operator_prod: {
        uid: "user-prod",
        name: "Operator Produksi",
        username: "operator_prod",
        email: "operator@miset.test",
        roles: ["supervisor"],
        permissions: ["view_production", "manage_production", "view_inventory"],
        store_uid: "store-1",
        stores: [STORE],
    },
};

const BASE_PRODUCTS = [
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
];

let PRODUCTS = structuredClone(BASE_PRODUCTS);

const CASH_ACCOUNTS = [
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

const EXPENSE_CATEGORIES = [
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

let productions = [];
let prodCounter = 1;

const PRICING_EXPENSE_POOL = [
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

let pricingMappings = {};
let pricingSnapshots = {};
let pricingHistory = {};
let productPriceLogs = {};

function buildInitialPricingState() {
    PRODUCTS = structuredClone(BASE_PRODUCTS);
    pricingMappings = {
        "cat-sablon": "direct_batch_cost",
        "cat-packing": "direct_batch_cost",
        "cat-listrik": null,
        "cat-kemasan": null,
    };
    const nowIso = new Date().toISOString();
    const pastIso = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString();

    const makeSnap = (uid, prodUid, status, lookback, overhead, fullCost, recPrice, action, warnings) => ({
        uid,
        store_uid: STORE.uid,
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

    pricingSnapshots = {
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

    pricingHistory = {
        "kaos-m": [
            { ...makeSnap("rec-m-0", "kaos-m", "superseded", 30, 7000, 41257, 50000, "stable", []), calculated_at: pastIso },
            pricingSnapshots["kaos-m"],
        ],
        "kaos-l": [pricingSnapshots["kaos-l"]],
    };

    productPriceLogs = {
        "kaos-m": [
            {
                uid: "plog-1",
                product_uid: "kaos-m",
                store_uid: STORE.uid,
                store: { uid: STORE.uid, nama: STORE.nama },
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
}

buildInitialPricingState();

function buildCostMappingBoard(lookbackDays = 30) {
    const layerDefs = [
        { key: "direct_batch_cost", order: 1, name: "Biaya Proses per Batch", primary_source: "batch", description: "Biaya langsung pada tiap batch produksi", safety_note: null },
        { key: "monthly_overhead", order: 2, name: "Biaya Operasional Bulanan", primary_source: "overhead", description: "Listrik, sewa, dan biaya rutin toko", safety_note: null },
        { key: "raw_material_hpp", order: 3, name: "Tambahan Bahan Penunjang Non-Stok", primary_source: "raw_material", description: "Bahan penunjang di luar stok gudang", safety_note: "Jangan masukkan bahan baku stok gudang." },
    ];
    const multiplier = lookbackDays === 90 ? 3 : lookbackDays === 60 ? 2 : 1;
    const allChips = PRICING_EXPENSE_POOL.map((c) => ({
        ...c,
        amount_window: c.amount_window * multiplier,
        cost_component: pricingMappings[c.expense_category_uid] ?? null,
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

function sendJson(res, status, data) {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
}

function readBody(req) {
    return new Promise((resolve) => {
        let raw = "";
        req.on("data", (chunk) => {
            raw += chunk;
        });
        req.on("end", () => {
            try {
                resolve(raw ? JSON.parse(raw) : {});
            } catch {
                resolve({});
            }
        });
    });
}

function getAuthUser(req) {
    const auth = req.headers.authorization || "";
    const token = auth.replace(/^Bearer\s+/i, "");
    if (token === "token-operator_prod") return USERS.operator_prod;
    return USERS.owner_admin;
}

function computeProductionRecord(uid, nomor, body, user) {
    const isCompleted = body.status === "completed";
    const qtyKotorTotal = (body.outputs || []).reduce(
        (sum, o) => sum + Number(o.kuantitas || 0) + Number(o.reject_kuantitas || 0),
        0,
    );

    let totalBahan = 0;
    const materials = (body.materials || []).map((m, idx) => {
        const prod = PRODUCTS.find((p) => p.uid === m.product_uid) || PRODUCTS[0];
        const qty = Number(m.kuantitas || 0);
        const harga = Number(m.harga_satuan || prod.harga_beli_avg || 0);
        const subtotal = Math.round(qty * harga);
        totalBahan += subtotal;
        return {
            uid: `pm-${uid}-${idx}`,
            production_uid: uid,
            product_uid: prod.uid,
            kuantitas: qty,
            harga_satuan: harga,
            subtotal,
            keterangan: m.keterangan || null,
            product: {
                ...prod,
                stok: isCompleted ? Math.max(0, Number((prod.stok - qty).toFixed(4))) : prod.stok,
            },
        };
    });

    let totalTambahan = 0;
    const additionalCosts = (body.additional_costs || []).map((c, idx) => {
        const cat = EXPENSE_CATEGORIES.find((e) => e.uid === c.expense_category_uid) || EXPENSE_CATEGORIES[0];
        const tipe = c.tipe_hitung || "total";
        const nominal =
            tipe === "per_unit"
                ? Math.round(Number(c.tarif || 0) * qtyKotorTotal)
                : Math.round(Number(c.nominal || 0));
        totalTambahan += nominal;
        return {
            uid: `pac-${uid}-${idx}`,
            production_uid: uid,
            expense_category_uid: cat.uid,
            expense_uid: isCompleted && nominal > 0 ? `exp-${uid}-${idx}` : null,
            nama_biaya: c.nama_biaya || cat.nama,
            tipe_hitung: tipe,
            tarif: tipe === "per_unit" ? Number(c.tarif || 0) : null,
            nominal,
            expense_category: cat,
            expense:
                isCompleted && nominal > 0
                    ? {
                        uid: `exp-${uid}-${idx}`,
                        nomor_pengeluaran: `EXP-20261217-0${idx + 1}`,
                        status: "active",
                        amount: nominal,
                    }
                    : null,
        };
    });

    let totalQtyOutput = 0;
    let totalQtyReject = 0;
    let totalNilaiReject = 0;
    const outputs = (body.outputs || []).map((o, idx) => {
        const prod = PRODUCTS.find((p) => p.uid === o.product_uid) || PRODUCTS[2];
        const good = Number(o.kuantitas || 0);
        const rej = Number(o.reject_kuantitas || 0);
        const hpp = qtyKotorTotal > 0 ? Math.round(totalBahan / qtyKotorTotal) : 0;
        const sub = Math.round(good * hpp);
        const nilRej = Math.round(rej * hpp);
        totalQtyOutput += good;
        totalQtyReject += rej;
        totalNilaiReject += nilRej;
        return {
            uid: `po-${uid}-${idx}`,
            production_uid: uid,
            product_uid: prod.uid,
            kuantitas: good,
            reject_kuantitas: rej,
            recommended_hpp_satuan: hpp,
            hpp_satuan: hpp,
            subtotal_hpp: sub,
            nilai_reject: nilRej,
            update_harga_jual: Boolean(o.update_harga_jual),
            harga_jual_lama: prod.harga,
            harga_jual_baru: o.harga_jual_baru || null,
            product: {
                ...prod,
                stok: isCompleted ? prod.stok + good : prod.stok,
                harga_beli_avg: hpp,
            },
        };
    });

    const cashAccount = body.cash_account_uid
        ? CASH_ACCOUNTS.find((a) => a.uid === body.cash_account_uid) || null
        : null;

    return {
        uid,
        store_uid: STORE.uid,
        cash_account_uid: body.cash_account_uid || null,
        cash_account: cashAccount,
        nomor_produksi: nomor,
        tanggal: body.tanggal_mulai,
        tanggal_mulai: body.tanggal_mulai,
        tanggal_selesai: isCompleted ? body.tanggal_mulai : null,
        status: isCompleted ? "completed" : "draft",
        catatan: body.catatan || null,
        total_biaya_bahan: totalBahan,
        total_biaya_tambahan: totalTambahan,
        total_biaya_bersih: totalBahan,
        metode_alokasi: body.metode_alokasi || "sales_value",
        total_qty_output: totalQtyOutput,
        total_qty_reject: totalQtyReject,
        total_nilai_reject: totalNilaiReject,
        created_at: new Date().toISOString(),
        user: { uid: user.uid, name: user.name },
        materials,
        additional_costs: additionalCosts,
        outputs,
    };
}

const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
    const pathname = reqUrl.pathname;

    if (pathname === "/health") {
        return sendJson(res, 200, { ok: true });
    }

    if (pathname === "/__reset" && req.method === "POST") {
        productions = [];
        prodCounter = 1;
        buildInitialPricingState();
        return sendJson(res, 200, { reset: true });
    }

    if (pathname === "/api/v1/auth/login" && req.method === "POST") {
        const body = await readBody(req);
        const user = USERS[body.username] || USERS.owner_admin;
        return sendJson(res, 200, {
            status: "success",
            data: {
                access_token: `token-${user.username}`,
                user,
            },
        });
    }

    if (pathname === "/api/v1/auth/me") {
        return sendJson(res, 200, { status: "success", data: { user: getAuthUser(req) } });
    }

    if (pathname === "/api/v1/license/status") {
        return sendJson(res, 200, {
            status: "success",
            data: {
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
                ],
                expires_at: "2099-12-31T00:00:00Z",
                last_synced_at: new Date().toISOString(),
            },
        });
    }

    if (pathname === "/api/v1/settings") {
        return sendJson(res, 200, {
            status: "success",
            data: [
                { uid: "s-1", key: "app_name", value: "Miset Konveksi", label: "Nama", description: "", group_name: "general", value_type: "string" },
                { uid: "s-2", key: "hpp_adjustment_method", value: "average", label: "HPP", description: "", group_name: "inventory", value_type: "string" },
            ],
        });
    }

    if (pathname === "/api/v1/settings/app_name") {
        return sendJson(res, 200, { status: "success", data: { key: "app_name", value: "Miset Konveksi" } });
    }
    if (pathname === "/api/v1/settings/app_logo_url") {
        return sendJson(res, 200, { status: "success", data: { key: "app_logo_url", value: null } });
    }

    if (pathname === "/api/v1/stores") {
        return sendJson(res, 200, {
            status: "success",
            data: [STORE],
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
        });
    }

    if (pathname.startsWith("/api/v1/products/barcode/")) {
        const query = decodeURIComponent(pathname.replace("/api/v1/products/barcode/", "")).toLowerCase();
        const isRawParam = reqUrl.searchParams.get("is_raw_material");
        const matched = PRODUCTS.filter((p) => {
            if (isRawParam === "1" && !p.is_raw_material) return false;
            if (isRawParam === "0" && p.is_raw_material) return false;
            return (
                p.nama.toLowerCase().includes(query) ||
                (p.barcode || "").toLowerCase().includes(query)
            );
        });
        return sendJson(res, 200, { status: "success", data: matched });
    }

    const productDetailMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)$/);
    if (productDetailMatch && req.method === "GET") {
        const found = PRODUCTS.find((p) => p.uid === productDetailMatch[1]);
        if (!found) return sendJson(res, 404, { message: "Not found" });
        return sendJson(res, 200, { status: "success", data: found });
    }

    if (pathname === "/api/v1/cash-accounts") {
        return sendJson(res, 200, { status: "success", data: CASH_ACCOUNTS });
    }

    if (pathname === "/api/v1/expense-categories") {
        return sendJson(res, 200, { status: "success", data: EXPENSE_CATEGORIES });
    }

    // ─── Price Recommendations & Cost Mappings ──────────────────────────────
    if (pathname === "/api/v1/price-recommendations/cost-mappings" && req.method === "GET") {
        const lookback = Number(reqUrl.searchParams.get("lookback_days") || 30);
        return sendJson(res, 200, { status: "success", data: buildCostMappingBoard(lookback) });
    }

    if (pathname === "/api/v1/price-recommendations/cost-mappings" && req.method === "PUT") {
        const user = getAuthUser(req);
        const canEditMapping =
            user.roles.includes("admin") ||
            user.permissions.includes("manage_production") ||
            user.permissions.includes("manage_expenses") ||
            user.permissions.includes("manage_products");
        if (!canEditMapping) {
            return sendJson(res, 403, { message: "Forbidden" });
        }
        const body = await readBody(req);
        for (const item of body.mappings || []) {
            pricingMappings[item.expense_category_uid] = item.cost_component ?? null;
        }
        return sendJson(res, 200, {
            status: "success",
            message: "Pemetaan biaya berhasil diperbarui.",
            data: buildCostMappingBoard(Number(body.lookback_days || 30)),
        });
    }

    if (pathname === "/api/v1/price-recommendations/summary" && req.method === "GET") {
        const lookback = Number(reqUrl.searchParams.get("lookback_days") || 30);
        const finishedProducts = PRODUCTS.filter((p) => !p.is_raw_material && !p.is_jasa);
        const allItems = finishedProducts.map((p) => pricingSnapshots[p.uid]);
        const board = buildCostMappingBoard(lookback);
        const directTotal = board.components.find((c) => c.key === "direct_batch_cost")?.amount_window ?? 0;
        const overheadTotal = board.components.find((c) => c.key === "monthly_overhead")?.amount_window ?? 0;
        const rawExtraTotal = board.components.find((c) => c.key === "raw_material_hpp")?.amount_window ?? 0;
        return sendJson(res, 200, {
            status: "success",
            message: "Ringkasan rekomendasi harga berhasil dimuat.",
            data: {
                settings: { margin_mode: "preserve_net_margin", min_change_threshold: 1000, rounding_step: 500, lookback_days: lookback },
                summary: {
                    total_products: allItems.length,
                    increase: allItems.filter((s) => s?.action_suggestion === "increase").length,
                    decrease: allItems.filter((s) => s?.action_suggestion === "decrease").length,
                    stable: allItems.filter((s) => s?.action_suggestion === "stable").length,
                    hold: allItems.filter((s) => s?.action_suggestion === "hold").length,
                    uncached: allItems.filter((s) => !s).length,
                    fresh: allItems.filter((s) => Boolean(s)).length,
                },
                mapped_costs: {
                    window_start: board.window_start,
                    window_end: board.window_end,
                    assigned_window_total: board.summary.assigned_window_total,
                    direct_batch_total: directTotal,
                    monthly_overhead_total: overheadTotal,
                    raw_material_extra_total: rawExtraTotal,
                },
            },
        });
    }

    if (pathname === "/api/v1/price-recommendations" && req.method === "GET") {
        const page = Math.max(1, Number(reqUrl.searchParams.get("page") || 1));
        const perPage = Math.min(100, Math.max(1, Number(reqUrl.searchParams.get("per_page") || 15)));
        const actionFilter = reqUrl.searchParams.get("action") || "all";
        const searchFilter = (reqUrl.searchParams.get("search") || reqUrl.searchParams.get("q") || "").toLowerCase();
        const finishedProducts = PRODUCTS.filter((p) => !p.is_raw_material && !p.is_jasa);
        const allItems = finishedProducts.map((p) => {
            const snap = pricingSnapshots[p.uid];
            return {
                product_uid: p.uid,
                nama: p.nama,
                barcode: p.barcode,
                category_nama: "Kaos Polos",
                current_selling_price: p.harga_jual ?? p.harga,
                raw_material_hpp_current: snap ? snap.raw_material_hpp : 30208,
                previous_raw_material_hpp: snap ? snap.previous_raw_material_hpp : null,
                previous_full_cost_per_unit: snap ? snap.previous_full_cost_per_unit : null,
                direct_production_cost_per_unit: snap ? snap.direct_production_cost_per_unit : 0,
                general_overhead_per_unit: snap ? snap.general_overhead_per_unit : 0,
                full_cost_per_unit: snap ? snap.full_cost_per_unit : null,
                actual_net_margin_percent: snap ? snap.actual_net_margin_percent : null,
                target_margin_percent: snap ? snap.target_margin_percent : null,
                recommended_selling_price: snap ? snap.recommended_selling_price : null,
                applied_selling_price: snap ? snap.applied_selling_price : null,
                price_delta: snap ? snap.price_delta : null,
                action_suggestion: snap ? snap.action_suggestion : "uncached",
                status: snap ? snap.status : "uncached",
                is_fresh: Boolean(snap),
                calculated_at: snap ? snap.calculated_at : null,
                warnings: snap ? snap.warnings_json : [],
            };
        });
        const filteredItems = allItems.filter((item) => {
            if (actionFilter !== "all") {
                if (actionFilter === "uncached" && item.is_fresh) return false;
                if (actionFilter !== "uncached" && item.action_suggestion !== actionFilter) return false;
            }
            if (searchFilter && !item.nama.toLowerCase().includes(searchFilter) && !(item.barcode || "").toLowerCase().includes(searchFilter)) {
                return false;
            }
            return true;
        });
        const total = filteredItems.length;
        const lastPage = Math.max(1, Math.ceil(total / perPage));
        const offset = (page - 1) * perPage;
        const pagedItems = filteredItems.slice(offset, offset + perPage);
        return sendJson(res, 200, {
            status: "success",
            data: pagedItems,
            meta: {
                current_page: page,
                last_page: lastPage,
                per_page: perPage,
                total,
            },
        });
    }

    if (pathname === "/api/v1/price-recommendations/calculate-bulk" && req.method === "POST") {
        const body = await readBody(req);
        const allSnaps = Object.values(pricingSnapshots);
        const targetSnaps = body.only_stale ? [] : allSnaps;
        const limit = Math.min(500, Math.max(1, Number(body.limit || 500)));
        const offset = Math.max(0, Number(body.offset || 0));
        const slice = targetSnaps.slice(offset, offset + limit);
        const nextOffset = offset + slice.length < targetSnaps.length ? offset + slice.length : null;
        return sendJson(res, 200, {
            status: "success",
            message: "Berhasil menghitung ulang rekomendasi harga.",
            data: {
                recalculated_count: slice.length,
                total_products: targetSnaps.length,
                processed_offset: offset,
                limit,
                next_offset: nextOffset,
                has_more: nextOffset !== null,
                summary: {
                    increase: allSnaps.filter((s) => s.action_suggestion === "increase").length,
                    decrease: allSnaps.filter((s) => s.action_suggestion === "decrease").length,
                    stable: allSnaps.filter((s) => s.action_suggestion === "stable").length,
                    hold: allSnaps.filter((s) => s.action_suggestion === "hold").length,
                },
            },
        });
    }

    const priceRecDetailMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)\/price-recommendation$/);
    if (priceRecDetailMatch && req.method === "GET") {
        const snap = pricingSnapshots[priceRecDetailMatch[1]];
        if (!snap) return sendJson(res, 404, { message: "Not found" });
        return sendJson(res, 200, { status: "success", data: { recommendation: snap, cache_hit: true } });
    }

    const priceRecCalcMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)\/price-recommendation\/calculate$/);
    if (priceRecCalcMatch && req.method === "POST") {
        const prodUid = priceRecCalcMatch[1];
        const snap = pricingSnapshots[prodUid];
        if (!snap) return sendJson(res, 404, { message: "Not found" });
        const body = await readBody(req);
        const lookback = Number(body.lookback_days || snap.lookback_days || 30);
        const marginMode = body.margin_mode || snap.margin_mode;
        const overhead = lookback === 90 ? 6200 : snap.general_overhead_per_unit;
        const fullCost = snap.raw_material_hpp + snap.direct_production_cost_per_unit + overhead;
        const recPrice = lookback === 90 ? 51000 : marginMode === "apply_master_margin" ? 64000 : 53500;
        const updated = {
            ...snap,
            uid: `rec-${prodUid}-${Date.now()}`,
            lookback_days: lookback,
            margin_mode: marginMode,
            general_overhead_per_unit: overhead,
            full_cost_per_unit: fullCost,
            recommended_selling_price: recPrice,
            raw_recommended_price: recPrice,
            price_delta: recPrice - snap.current_selling_price,
            warnings_json: lookback === 90 ? [] : snap.warnings_json,
            calculated_at: new Date().toISOString(),
        };
        pricingSnapshots[prodUid] = updated;
        pricingHistory[prodUid] = [updated, ...(pricingHistory[prodUid] || [])];
        return sendJson(res, 200, { status: "success", data: { recommendation: updated, cache_hit: false } });
    }

    const priceRecApplyMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)\/price-recommendation\/apply$/);
    if (priceRecApplyMatch && req.method === "POST") {
        const user = getAuthUser(req);
        if (!user.roles.includes("admin") && !user.permissions.includes("manage_products")) {
            return sendJson(res, 403, { message: "Forbidden - manage_products required" });
        }
        const prodUid = priceRecApplyMatch[1];
        const snap = pricingSnapshots[prodUid];
        const prod = PRODUCTS.find((p) => p.uid === prodUid);
        if (!snap || !prod) return sendJson(res, 404, { message: "Not found" });
        const body = await readBody(req);
        const finalPrice = Number(body.final_selling_price || snap.recommended_selling_price);
        const oldPrice = prod.harga_jual ?? prod.harga;
        prod.harga = finalPrice;
        prod.harga_jual = finalPrice;
        const updated = {
            ...snap,
            status: "applied",
            applied_selling_price: finalPrice,
            current_selling_price: finalPrice,
            applied_at: new Date().toISOString(),
            applied_by: { uid: user.uid, name: user.name },
        };
        pricingSnapshots[prodUid] = updated;
        pricingHistory[prodUid] = (pricingHistory[prodUid] || []).map((h, i) => (i === 0 ? updated : h));
        productPriceLogs[prodUid] = [
            {
                uid: `plog-${Date.now()}`,
                product_uid: prodUid,
                store_uid: STORE.uid,
                store: { uid: STORE.uid, nama: STORE.nama },
                harga_beli_lama: snap.raw_material_hpp,
                harga_beli_baru: snap.raw_material_hpp,
                harga_beli_avg_lama: snap.raw_material_hpp,
                harga_beli_avg_baru: snap.raw_material_hpp,
                harga_jual_lama: oldPrice,
                harga_jual_baru: finalPrice,
                sumber: "price_recommendation",
                referensi_uid: updated.uid,
                catatan: body.catatan || "Penetapan harga rekomendasi kantor",
                user: { uid: user.uid, name: user.name },
                created_at: new Date().toISOString(),
            },
            ...(productPriceLogs[prodUid] || []),
        ];
        return sendJson(res, 200, {
            status: "success",
            message: "Harga jual berhasil diterapkan.",
            data: { recommendation: updated, product_uid: prodUid, store_uid: STORE.uid, applied_selling_price: finalPrice },
        });
    }

    const priceRecHistMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)\/price-recommendations\/history$/);
    if (priceRecHistMatch && req.method === "GET") {
        const list = pricingHistory[priceRecHistMatch[1]] || [];
        return sendJson(res, 200, {
            status: "success",
            data: list,
            meta: { current_page: 1, last_page: 1, per_page: 10, total: list.length },
        });
    }

    const priceLogsMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)\/price-logs$/);
    if (priceLogsMatch && req.method === "GET") {
        const list = productPriceLogs[priceLogsMatch[1]] || [];
        return sendJson(res, 200, {
            status: "success",
            data: list,
            meta: { current_page: 1, last_page: 1, per_page: 10, total: list.length },
        });
    }

    if (pathname === "/api/v1/inventory/suppliers/all") {
        return sendJson(res, 200, { status: "success", data: [{ uid: "sup-1", nama: "Supplier Kain Bandung" }] });
    }
    if (pathname === "/api/v1/purchase/order/outstanding") {
        return sendJson(res, 200, { status: "success", data: [] });
    }

    if (pathname === "/api/v1/productions" && req.method === "GET") {
        return sendJson(res, 200, {
            status: "success",
            data: productions,
            meta: { current_page: 1, last_page: 1, per_page: 15, total: productions.length },
        });
    }

    if (pathname === "/api/v1/productions" && req.method === "POST") {
        const user = getAuthUser(req);
        const body = await readBody(req);
        const hasExpenses = Array.isArray(body.additional_costs) && body.additional_costs.length > 0;
        if (
            hasExpenses &&
            !user.roles.includes("admin") &&
            !user.permissions.includes("manage_expenses") &&
            !user.permissions.includes("manage_cash_accounts")
        ) {
            return sendJson(res, 403, { message: "Forbidden - expense permission required" });
        }

        const uid = `prd-uid-${prodCounter}`;
        const nomor = `PRD-20261217-00${prodCounter}`;
        prodCounter++;
        const record = computeProductionRecord(uid, nomor, body, user);
        productions.unshift(record);
        return sendJson(res, 201, { status: "success", message: "Produksi disimpan.", data: record });
    }

    const detailMatch = pathname.match(/^\/api\/v1\/productions\/([^/]+)$/);
    if (detailMatch && req.method === "GET") {
        const found = productions.find((p) => p.uid === detailMatch[1]);
        if (!found) return sendJson(res, 404, { message: "Not found" });
        return sendJson(res, 200, { status: "success", data: found });
    }

    const voidMatch = pathname.match(/^\/api\/v1\/productions\/([^/]+)\/void$/);
    if (voidMatch && req.method === "POST") {
        const found = productions.find((p) => p.uid === voidMatch[1]);
        if (!found) return sendJson(res, 404, { message: "Not found" });
        found.status = "void";
        found.voided_at = new Date().toISOString();
        found.additional_costs = (found.additional_costs || []).map((c) => ({
            ...c,
            expense: c.expense ? { ...c.expense, status: "void" } : null,
        }));
        return sendJson(res, 200, { status: "success", data: found });
    }

    return sendJson(res, 200, { status: "success", data: [] });
});

server.listen(PORT, "127.0.0.1", () => {
    console.log(`Mock BE API listening on http://127.0.0.1:${PORT}`);
});
