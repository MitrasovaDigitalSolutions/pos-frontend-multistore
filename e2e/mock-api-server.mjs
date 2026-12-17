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

const PRODUCTS = [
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
        harga_beli: 0,
        harga_beli_avg: 0,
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
        harga_beli: 0,
        harga_beli_avg: 0,
        stok: 0,
        satuan: "pcs",
        unit: { uid: "u-pcs", nama: "Pcs", simbol: "pcs" },
        is_raw_material: false,
        is_jasa: false,
        status: "active",
    },
];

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
