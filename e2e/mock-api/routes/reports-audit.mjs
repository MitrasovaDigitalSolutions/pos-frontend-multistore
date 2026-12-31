import { paginate, sendJson } from "../helpers.mjs";
import { STORE_BRANCH, STORE_HQ, state } from "../state.mjs";

export async function handleReportsAuditRoutes(req, res, pathname, reqUrl) {
    const todayDate = new Date().toISOString().slice(0, 10);

    // ─── PDF Prints (minimal valid PDF header) ──────────────────────────────
    if (pathname.startsWith("/api/v1/reports/print/") || pathname.startsWith("/api/v1/reports/central/print/")) {
        res.writeHead(200, { "Content-Type": "application/pdf" });
        res.end("%PDF-1.4\n%%EOF\n");
        return true;
    }

    // ─── Dashboard Summary, History & Jasa vs Product ───────────────────────
    if (pathname === "/api/v1/reports/summary" && req.method === "GET") {
        sendJson(res, 200, {
            status: "success",
            data: {
                net_sales: 2500000,
                gross_sales: 2600000,
                sales_count: 14,
                items_sold: 42,
                tax_total: 0,
                discount_total: 100000,
                total_cogs: 1400000,
                gross_profit: 1100000,
                profit_margin: 44,
                total_expenses: 300000,
                total_recurring_expenses: 100000,
                total_one_time_expenses: 200000,
                net_profit: 800000,
                top_products: [],
                top_products_by_quantity: [],
                top_products_by_profit: [],
                top_categories: [
                    { category_name: "Minuman", quantity: 25, revenue: 1500000, profit: 600000, profit_margin: 40 },
                    { category_name: "Konveksi", quantity: 17, revenue: 1000000, profit: 500000, profit_margin: 50 },
                ],
            },
        });
        return true;
    }

    if (pathname === "/api/v1/reports/chart-histories" && req.method === "GET") {
        sendJson(res, 200, {
            status: "success",
            data: [
                { date: "2026-12-23", net_sales: 1000000, gross_profit: 450000, expenses: 100000 },
                { date: todayDate, net_sales: 1500000, gross_profit: 650000, expenses: 200000 },
            ],
        });
        return true;
    }

    if (pathname === "/api/v1/reports/sales/jasa-vs-product" && req.method === "GET") {
        sendJson(res, 200, {
            status: "success",
            data: {
                from: reqUrl.searchParams.get("from") || todayDate,
                to: reqUrl.searchParams.get("to") || todayDate,
                total_jasa_sales: 300000,
                total_product_sales: 2200000,
                total_jasa_profit: 250000,
                total_product_profit: 850000,
                total_jasa_quantity: 10,
                total_product_quantity: 32,
            },
        });
        return true;
    }

    // ─── Single-Store Reports ───────────────────────────────────────────────
    if (pathname === "/api/v1/reports/laba-rugi" && req.method === "GET") {
        sendJson(res, 200, {
            status: "success",
            data: {
                from: reqUrl.searchParams.get("from") || todayDate,
                to: reqUrl.searchParams.get("to") || todayDate,
                interval: reqUrl.searchParams.get("interval") || "daily",
                report_data: [
                    {
                        tanggal: "30 Des 2026",
                        date_raw: todayDate,
                        no_faktur: "TRX-LR-001",
                        keterangan: "Penjualan Harian",
                        tipe: "sale",
                        h_jual: 1500000,
                        hpp: 900000,
                        diskon: 50000,
                        laba_rugi: 550000,
                    },
                    {
                        tanggal: "30 Des 2026",
                        date_raw: todayDate,
                        no_faktur: "EXP-LR-001",
                        keterangan: "Listrik Bulanan",
                        tipe: "expense",
                        h_jual: 0,
                        hpp: 0,
                        diskon: 0,
                        laba_rugi: -200000,
                    },
                ],
                total_h_jual: 1500000,
                total_hpp: 900000,
                total_diskon: 50000,
                total_laba_rugi: 350000,
                total_laba_penjualan: 550000,
                total_pengeluaran: 200000,
            },
        });
        return true;
    }

    if (pathname === "/api/v1/reports/penjualan" && req.method === "GET") {
        const rows = [
            {
                no: 1,
                tanggal: "30 Des 2026",
                tanggal_raw: todayDate,
                no_faktur: "TRX-RPT-001",
                operator: "Miset Owner",
                jumlah: 500000,
                total_net: 500000,
                daftar_barang: [{ nama_barang: "Air Mineral Dus 600ml", satuan: "dus", qty: 10, harga_jual: 50000, subtotal: 500000 }],
            },
        ];
        sendJson(res, 200, {
            status: "success",
            data: {
                from: reqUrl.searchParams.get("from") || todayDate,
                to: reqUrl.searchParams.get("to") || todayDate,
                sales: paginate(rows, reqUrl.searchParams),
                total_amount: 500000,
                include_items: reqUrl.searchParams.get("include_items") === "true",
            },
        });
        return true;
    }

    if (pathname === "/api/v1/reports/sales/by-category" && req.method === "GET") {
        sendJson(res, 200, {
            status: "success",
            data: {
                from: reqUrl.searchParams.get("from") || todayDate,
                to: reqUrl.searchParams.get("to") || todayDate,
                data: [
                    { category_uid: "cat-minuman", category: "Minuman", total_sales: 1500000, total_profit: 600000, total_quantity: 25, percentage_sales: 60 },
                    { category_uid: "cat-konveksi", category: "Konveksi", total_sales: 1000000, total_profit: 500000, total_quantity: 17, percentage_sales: 40 },
                ],
            },
        });
        return true;
    }

    if (pathname === "/api/v1/reports/pembelian" && req.method === "GET") {
        sendJson(res, 200, {
            status: "success",
            data: {
                from: reqUrl.searchParams.get("from") || todayDate,
                to: reqUrl.searchParams.get("to") || todayDate,
                receivings: [
                    {
                        no: 1,
                        tanggal: "30 Des 2026",
                        tanggal_raw: todayDate,
                        no_faktur: "INV-SEED-001",
                        supplier: "Supplier Kain Bandung",
                        operator: "Miset Owner",
                        pembayaran: "TEMPO",
                        jumlah: 350000,
                        retur: 0,
                        total_net: 350000,
                        hutang: 350000,
                        daftar_barang: [{ nama_barang: "Air Mineral Dus 600ml", satuan: "dus", qty_beli: 10, qty_retur: 0, net_qty: 10, harga_beli: 35000, subtotal_net: 350000 }],
                        riwayat_pembayaran: { history: [], total_dibayar_kotor: 0, pengembalian_dana_refund: 0, total_dibayar_bersih: 0, sisa_hutang: 350000 },
                    },
                ],
                total_amount: 350000,
                total_retur: 0,
                total_net: 350000,
                total_hutang: 350000,
                include_items: true,
                include_payments: true,
            },
        });
        return true;
    }

    if (pathname === "/api/v1/reports/pengeluaran" && req.method === "GET") {
        sendJson(res, 200, {
            status: "success",
            data: {
                from: reqUrl.searchParams.get("from") || todayDate,
                to: reqUrl.searchParams.get("to") || todayDate,
                expenses: state.expenses,
                total_amount: state.expenses.reduce((s, e) => s + Number(e.amount || 0), 0),
            },
        });
        return true;
    }

    // ─── Central Consolidated Reports ───────────────────────────────────────
    if (pathname === "/api/v1/reports/central/overview" && req.method === "GET") {
        sendJson(res, 200, {
            status: "success",
            data: {
                from: reqUrl.searchParams.get("from") || todayDate,
                to: reqUrl.searchParams.get("to") || todayDate,
                stores_count: 2,
                sales_count: 22,
                items_sold: 60,
                gross_sales: 4200000,
                discount_total: 100000,
                tax_total: 0,
                net_sales: 4100000,
                total_cogs: 2300000,
                gross_profit: 1800000,
                profit_margin: 43.9,
                total_expenses: 500000,
                total_recurring_expenses: 200000,
                total_one_time_expenses: 300000,
                net_profit: 1300000,
                stores: [
                    { store_uid: STORE_HQ.uid, store_name: STORE_HQ.nama, is_central: true, sales_count: 14, net_sales: 2500000, gross_profit: 1100000, profit_margin: 44, total_expenses: 300000, net_profit: 800000 },
                    { store_uid: STORE_BRANCH.uid, store_name: STORE_BRANCH.nama, is_central: false, sales_count: 8, net_sales: 1600000, gross_profit: 700000, profit_margin: 43.75, total_expenses: 200000, net_profit: 500000 },
                ],
            },
        });
        return true;
    }

    if (pathname === "/api/v1/reports/central/stores" && req.method === "GET") {
        sendJson(res, 200, {
            status: "success",
            data: {
                from: reqUrl.searchParams.get("from") || todayDate,
                to: reqUrl.searchParams.get("to") || todayDate,
                stores: [
                    { store_uid: STORE_HQ.uid, store_name: STORE_HQ.nama, is_central: true, sales_count: 14, net_sales: 2500000, gross_profit: 1100000, profit_margin: 44, total_expenses: 300000, net_profit: 800000, average_transaction_value: 178571, stock_value: 12000000, total_stock_qty: 120, sku_count: 15 },
                    { store_uid: STORE_BRANCH.uid, store_name: STORE_BRANCH.nama, is_central: false, sales_count: 8, net_sales: 1600000, gross_profit: 700000, profit_margin: 43.75, total_expenses: 200000, net_profit: 500000, average_transaction_value: 200000, stock_value: 5000000, total_stock_qty: 50, sku_count: 10 },
                ],
                totals: { sales_count: 22, net_sales: 4100000, gross_profit: 1800000, total_expenses: 500000, net_profit: 1300000, stock_value: 17000000 },
            },
        });
        return true;
    }

    if (pathname === "/api/v1/reports/central/sales-trend" && req.method === "GET") {
        sendJson(res, 200, {
            status: "success",
            data: {
                from: reqUrl.searchParams.get("from") || todayDate,
                to: reqUrl.searchParams.get("to") || todayDate,
                interval: "daily",
                by_store: reqUrl.searchParams.get("by_store") === "true",
                series: [
                    { date: "2026-12-29", net_sales: 1800000, gross_profit: 800000, expenses: 200000 },
                    { date: todayDate, net_sales: 2300000, gross_profit: 1000000, expenses: 300000 },
                ],
                stores: [
                    { store_uid: STORE_HQ.uid, store_name: STORE_HQ.nama, data: [{ date: "2026-12-29", net_sales: 1100000, gross_profit: 500000, expenses: 120000 }, { date: todayDate, net_sales: 1400000, gross_profit: 600000, expenses: 180000 }] },
                    { store_uid: STORE_BRANCH.uid, store_name: STORE_BRANCH.nama, data: [{ date: todayDate, net_sales: 900000, gross_profit: 400000, expenses: 120000 }, { date: "2026-12-29", net_sales: 700000, gross_profit: 300000, expenses: 80000 }] },
                ],
            },
        });
        return true;
    }

    if (pathname === "/api/v1/reports/central/inventory" && req.method === "GET") {
        sendJson(res, 200, {
            status: "success",
            data: {
                stores: [
                    { store_uid: STORE_HQ.uid, store_name: STORE_HQ.nama, is_central: true, stock_value: 12000000, total_qty: 120, sku_count: 15 },
                    { store_uid: STORE_BRANCH.uid, store_name: STORE_BRANCH.nama, is_central: false, stock_value: 5000000, total_qty: 50, sku_count: 10 },
                ],
                totals: { stores_count: 2, stock_value: 17000000, total_qty: 170, sku_count: 25 },
            },
        });
        return true;
    }

    // ─── Activity Logs (Audit) ──────────────────────────────────────────────
    if (pathname === "/api/v1/activity-logs" && req.method === "GET") {
        const search = (reqUrl.searchParams.get("search") || "").toLowerCase();
        const moduleParam = reqUrl.searchParams.get("module");
        const modules = moduleParam ? moduleParam.split(",") : [];
        const filtered = state.activityLogs.filter((l) => {
            if (search && !(l.description || "").toLowerCase().includes(search) && !(l.action || "").toLowerCase().includes(search)) return false;
            if (modules.length > 0 && !(l.module || []).some((m) => modules.includes(m))) return false;
            return true;
        });
        sendJson(res, 200, { status: "success", ...paginate(filtered, reqUrl.searchParams) });
        return true;
    }

    return false;
}
