import { paginate, readBody, sendJson } from "../helpers.mjs";
import { state } from "../state.mjs";

function nextId(prefix) {
    state.wave4Counter += 1;
    return `${prefix}-${state.wave4Counter}`;
}

function hydrateSupplier(uid) {
    return state.suppliers.find((s) => s.uid === uid) || state.suppliers[0] || null;
}

function hydrateProduct(uid) {
    return state.products.find((p) => p.uid === uid) || null;
}

function recomputeReceivingDebt(rec) {
    const completedPaid = state.purchasePayments
        .filter((p) => p.referensi_uid === rec.uid && p.status === "completed")
        .reduce((sum, p) => sum + Number(p.total || 0), 0);
    const totalCredits = state.purchaseReturns
        .filter((r) => r.stock_receiving_uid === rec.uid && r.status === "completed" && r.resolution_type === "credit")
        .reduce((sum, r) => sum + Number(r.total_nominal || 0), 0);
    const dp = rec.metode_transaksi === "cash" ? Number(rec.nilai_faktur || 0) : Number(rec.nominal_bayar || 0);
    const totalPaid = Math.min(Number(rec.nilai_faktur || 0), dp + completedPaid + totalCredits);
    const sisa = Math.max(0, Number(rec.nilai_faktur || 0) - totalPaid);
    rec.total_dibayar = totalPaid;
    rec.sisa_hutang = sisa;
    if (sisa <= 0 && Number(rec.nilai_faktur || 0) > 0) {
        rec.status_pembayaran = "paid";
    } else if (totalPaid > 0) {
        rec.status_pembayaran = "partial";
    } else {
        rec.status_pembayaran = "unpaid";
    }
}

export async function handlePurchasingRoutes(req, res, pathname, reqUrl) {
    // ─── Purchase Orders ────────────────────────────────────────────────────
    if (pathname === "/api/v1/purchase/order/outstanding" && req.method === "GET") {
        const list = state.purchaseOrders.filter((o) => o.status === "ordered");
        sendJson(res, 200, { status: "success", ...paginate(list, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/purchase/order/bulk" && req.method === "POST") {
        const body = await readBody(req);
        const uid = nextId("po");
        const supplier = hydrateSupplier(body.supplier_uid);
        const items = (body.items || []).map((it, idx) => ({
            uid: `${uid}-i-${idx + 1}`,
            product_uid: it.product_uid,
            product: hydrateProduct(it.product_uid),
            kuantitas: Number(it.kuantitas || 0),
            kuantitas_diterima: 0,
            harga_estimasi: Number(it.harga_estimasi || 0),
        }));
        const total = items.reduce((s, i) => s + i.kuantitas * i.harga_estimasi, 0);
        const po = {
            uid,
            nomor_po: `PO-202612-${String(state.wave4Counter).padStart(3, "0")}`,
            supplier_uid: body.supplier_uid,
            supplier,
            tanggal_po: body.tanggal_po || new Date().toISOString(),
            status: body.status || "ordered",
            nilai_estimasi: total,
            catatan: body.catatan || null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            items,
        };
        state.purchaseOrders.unshift(po);
        sendJson(res, 201, { status: "success", message: "PO berhasil dibuat.", data: po });
        return true;
    }

    if (pathname === "/api/v1/purchase/order" && req.method === "GET") {
        const search = (reqUrl.searchParams.get("search") || "").toLowerCase();
        const status = reqUrl.searchParams.get("status");
        const filtered = state.purchaseOrders.filter((o) => {
            if (search && !o.nomor_po.toLowerCase().includes(search) && !(o.supplier?.nama || "").toLowerCase().includes(search)) return false;
            if (status && status !== "all" && o.status !== status) return false;
            return true;
        });
        sendJson(res, 200, { status: "success", ...paginate(filtered, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/purchase/order" && req.method === "POST") {
        const body = await readBody(req);
        const uid = nextId("po");
        const po = {
            uid,
            nomor_po: `PO-202612-${String(state.wave4Counter).padStart(3, "0")}`,
            supplier_uid: body.supplier_uid,
            supplier: hydrateSupplier(body.supplier_uid),
            tanggal_po: body.tanggal_po || new Date().toISOString(),
            status: "draft",
            nilai_estimasi: 0,
            catatan: body.catatan || null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            items: [],
        };
        state.purchaseOrders.unshift(po);
        sendJson(res, 201, { status: "success", data: po });
        return true;
    }

    const poItemsMatch = pathname.match(/^\/api\/v1\/purchase\/order\/([^/]+)\/items$/);
    if (poItemsMatch && (req.method === "POST" || req.method === "PUT")) {
        const po = state.purchaseOrders.find((o) => o.uid === poItemsMatch[1]);
        if (!po) return sendJson(res, 404, { status: "error", message: "PO tidak ditemukan." }), true;
        const body = await readBody(req);
        po.items = (body.items || []).map((it, idx) => ({
            uid: `${po.uid}-i-${idx + 1}`,
            product_uid: it.product_uid,
            product: hydrateProduct(it.product_uid),
            kuantitas: Number(it.kuantitas || 0),
            kuantitas_diterima: 0,
            harga_estimasi: Number(it.harga_estimasi || 0),
        }));
        po.nilai_estimasi = po.items.reduce((s, i) => s + i.kuantitas * i.harga_estimasi, 0);
        sendJson(res, 200, { status: "success", data: po });
        return true;
    }

    const poActionMatch = pathname.match(/^\/api\/v1\/purchase\/order\/([^/]+)\/(finalize|cancel|receivings)$/);
    if (poActionMatch) {
        const po = state.purchaseOrders.find((o) => o.uid === poActionMatch[1]);
        if (!po) return sendJson(res, 404, { status: "error", message: "PO tidak ditemukan." }), true;
        const action = poActionMatch[2];
        if (action === "receivings" && req.method === "GET") {
            const recs = state.receivings.filter((r) => r.purchase_order_uid === po.uid);
            sendJson(res, 200, { status: "success", ...paginate(recs, reqUrl.searchParams) });
            return true;
        }
        if (action === "finalize" && req.method === "POST") po.status = "ordered";
        if (action === "cancel" && req.method === "POST") po.status = "cancelled";
        sendJson(res, 200, { status: "success", data: po });
        return true;
    }

    const poDetailMatch = pathname.match(/^\/api\/v1\/purchase\/order\/([^/]+)$/);
    if (poDetailMatch) {
        const idx = state.purchaseOrders.findIndex((o) => o.uid === poDetailMatch[1]);
        if (idx === -1) return sendJson(res, 404, { status: "error", message: "PO tidak ditemukan." }), true;
        if (req.method === "GET") return sendJson(res, 200, { status: "success", data: state.purchaseOrders[idx] }), true;
        if (req.method === "PUT") {
            const body = await readBody(req);
            state.purchaseOrders[idx] = { ...state.purchaseOrders[idx], ...body, supplier: hydrateSupplier(body.supplier_uid || state.purchaseOrders[idx].supplier_uid) };
            return sendJson(res, 200, { status: "success", data: state.purchaseOrders[idx] }), true;
        }
        if (req.method === "DELETE") {
            state.purchaseOrders.splice(idx, 1);
            return sendJson(res, 200, { status: "success", message: "PO dihapus." }), true;
        }
    }

    // ─── Receivings ─────────────────────────────────────────────────────────
    if (pathname === "/api/v1/purchase/receiving/compare-prices" && req.method === "POST") {
        const body = await readBody(req);
        const results = (body.items || []).map((it) => {
            const prod = hydrateProduct(it.product_uid);
            const lama = Number(prod?.harga_beli || 0);
            const baru = Number(it.harga_beli || 0);
            const jualLama = Number(prod?.harga_jual || prod?.harga || 0);
            const marginLama = lama > 0 ? Math.round(((jualLama / lama) - 1) * 10000) / 100 : 20;
            return {
                product_uid: it.product_uid,
                nama: prod?.nama || "Produk",
                harga_beli_lama: lama,
                harga_beli_baru: baru,
                harga_beli_avg: Math.round((lama + baru) / 2),
                harga_jual_lama: jualLama,
                margin_lama: marginLama,
                harga_jual_saran_avg: Math.round(((lama + baru) / 2) * (1 + marginLama / 100)),
            };
        });
        sendJson(res, 200, { status: "success", data: results });
        return true;
    }

    if (pathname === "/api/v1/purchase/receiving/debts" && req.method === "GET") {
        const list = state.receivings.filter((r) => r.status === "completed" && r.sisa_hutang > 0);
        sendJson(res, 200, { status: "success", ...paginate(list, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/purchase/receiving/debts/summary" && req.method === "GET") {
        const map = new Map();
        for (const r of state.receivings) {
            if (r.status !== "completed" || r.sisa_hutang <= 0) continue;
            const prev = map.get(r.supplier_uid) || { supplier_uid: r.supplier_uid, supplier_nama: r.supplier_relationship?.nama || r.supplier || "Supplier", total_hutang: 0, count: 0 };
            prev.total_hutang += Number(r.sisa_hutang || 0);
            prev.count += 1;
            map.set(r.supplier_uid, prev);
        }
        sendJson(res, 200, { status: "success", ...paginate(Array.from(map.values()), reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/purchase/receiving/bulk" && req.method === "POST") {
        const body = await readBody(req);
        const uid = nextId("rec");
        const supplier = hydrateSupplier(body.supplier_uid);
        const items = (body.items || []).map((it, idx) => {
            const prod = hydrateProduct(it.product_uid);
            if (prod) {
                const before = Number(prod.stok || 0);
                prod.stok = before + Number(it.kuantitas || 0);
                if (it.update_harga_jual && it.harga_jual_baru) {
                    prod.harga_jual = Number(it.harga_jual_baru);
                    prod.harga = Number(it.harga_jual_baru);
                }
                state.stockMovements.unshift({
                    uid: nextId("mv"),
                    product_uid: prod.uid,
                    product: { uid: prod.uid, nama: prod.nama, barcode: prod.barcode },
                    tipe: "receive",
                    kuantitas: Number(it.kuantitas || 0),
                    stok_sebelum: before,
                    stok_sesudah: prod.stok,
                    alasan: `Penerimaan RCV-${uid}`,
                    user: { name: "Miset Owner" },
                    created_at: new Date().toISOString(),
                });
            }
            return {
                uid: `${uid}-i-${idx + 1}`,
                product_uid: it.product_uid,
                product: prod,
                kuantitas: Number(it.kuantitas || 0),
                harga_beli: Number(it.harga_beli || 0),
                batch_number: it.batch_number || null,
                expired_date: it.expired_date || null,
                subtotal: Number(it.kuantitas || 0) * Number(it.harga_beli || 0),
            };
        });
        const nilaiFaktur = Number(body.nilai_faktur ?? items.reduce((s, i) => s + i.subtotal, 0));
        const rec = {
            uid,
            nomor_penerimaan: `RCV-202612-${String(state.wave4Counter).padStart(3, "0")}`,
            purchase_order_uid: body.purchase_order_uid || null,
            supplier_uid: body.supplier_uid,
            supplier_relationship: supplier,
            supplier: supplier?.nama || "",
            nomor_faktur: body.nomor_faktur || null,
            nilai_faktur: nilaiFaktur,
            total_dibayar: 0,
            sisa_hutang: nilaiFaktur,
            status: body.status || "completed",
            status_pembayaran: body.metode_transaksi === "cash" ? "paid" : "unpaid",
            metode_transaksi: body.metode_transaksi || "credit",
            cash_account_uid: body.cash_account_uid || null,
            nominal_bayar: Number(body.nominal_bayar || 0),
            tanggal_terima: body.tanggal_terima || new Date().toISOString(),
            catatan: body.catatan || null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            items,
        };
        recomputeReceivingDebt(rec);
        state.receivings.unshift(rec);
        sendJson(res, 201, { status: "success", message: "Penerimaan berhasil dibuat.", data: rec });
        return true;
    }

    const retItemsMatch = pathname.match(/^\/api\/v1\/purchase\/receiving\/([^/]+)\/returnable-items$/);
    if (retItemsMatch && req.method === "GET") {
        const rec = state.receivings.find((r) => r.uid === retItemsMatch[1]);
        if (!rec) return sendJson(res, 200, { status: "success", data: [] }), true;
        const data = (rec.items || []).map((it) => {
            const returned = state.purchaseReturns
                .filter((ret) => ret.stock_receiving_uid === rec.uid && ret.status === "completed")
                .flatMap((ret) => ret.items || [])
                .filter((ri) => ri.product_uid === it.product_uid)
                .reduce((s, ri) => s + Number(ri.kuantitas || 0), 0);
            return {
                product_uid: it.product_uid,
                product: it.product || hydrateProduct(it.product_uid),
                kuantitas_diterima: Number(it.kuantitas || 0),
                kuantitas_diretur: returned,
                kuantitas_sisa: Math.max(0, Number(it.kuantitas || 0) - returned),
                harga_beli: Number(it.harga_beli || 0),
            };
        });
        sendJson(res, 200, { status: "success", data });
        return true;
    }

    if (pathname === "/api/v1/purchase/receiving" && req.method === "GET") {
        const search = (reqUrl.searchParams.get("search") || "").toLowerCase();
        const status = reqUrl.searchParams.get("status");
        const payStatus = reqUrl.searchParams.get("status_pembayaran");
        const filtered = state.receivings.filter((r) => {
            if (search && !r.nomor_penerimaan.toLowerCase().includes(search) && !(r.supplier || "").toLowerCase().includes(search)) return false;
            if (status && status !== "all" && r.status !== status) return false;
            if (payStatus && payStatus !== "all") {
                const allowed = payStatus.split(",");
                if (!allowed.includes(r.status_pembayaran)) return false;
            }
            return true;
        });
        sendJson(res, 200, { status: "success", ...paginate(filtered, reqUrl.searchParams) });
        return true;
    }

    const recDetailMatch = pathname.match(/^\/api\/v1\/purchase\/receiving\/([^/]+)$/);
    if (recDetailMatch && req.method === "GET") {
        const rec = state.receivings.find((r) => r.uid === recDetailMatch[1]);
        if (!rec) return sendJson(res, 404, { status: "error", message: "Penerimaan tidak ditemukan." }), true;
        return sendJson(res, 200, { status: "success", data: rec }), true;
    }

    // ─── Payments ───────────────────────────────────────────────────────────
    if (pathname === "/api/v1/purchase/payment/summary" && req.method === "GET") {
        const recUid = reqUrl.searchParams.get("receiving_uid");
        const rec = state.receivings.find((r) => r.uid === recUid);
        if (!rec) return sendJson(res, 404, { status: "error", message: "Penerimaan tidak ditemukan." }), true;
        recomputeReceivingDebt(rec);
        const pays = state.purchasePayments.filter((p) => p.referensi_uid === rec.uid && p.status === "completed");
        sendJson(res, 200, {
            status: "success",
            data: {
                receiving_uid: rec.uid,
                nomor_penerimaan: rec.nomor_penerimaan,
                total_faktur: rec.nilai_faktur,
                total_dibayar: rec.total_dibayar,
                sisa_hutang: rec.sisa_hutang,
                status_pembayaran: rec.status_pembayaran,
                payments: pays.map((p) => ({ uid: p.uid, jumlah: p.total, metode: p.metode_pembayaran, tanggal: p.created_at })),
            },
        });
        return true;
    }

    if (pathname === "/api/v1/purchase/payment" && req.method === "GET") {
        sendJson(res, 200, { status: "success", ...paginate(state.purchasePayments, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/purchase/payment" && req.method === "POST") {
        const body = await readBody(req);
        const rec = state.receivings.find((r) => r.uid === body.receiving_uid);
        if (!rec) return sendJson(res, 404, { status: "error", message: "Penerimaan tidak ditemukan." }), true;
        const uid = nextId("pay");
        const payment = {
            uid,
            nomor_transaksi: `PAY-202612-${String(state.wave4Counter).padStart(3, "0")}`,
            referensi_uid: rec.uid,
            stock_receiving: rec,
            cash_account_uid: body.cash_account_uid,
            metode_pembayaran: body.metode_pembayaran || "Cash",
            total: Number(body.jumlah_bayar || 0),
            status: "completed",
            nomor_referensi: body.nomor_referensi || null,
            catatan: body.catatan || null,
            created_at: new Date().toISOString(),
        };
        state.purchasePayments.unshift(payment);
        recomputeReceivingDebt(rec);
        sendJson(res, 201, { status: "success", message: "Pembayaran dicatat.", data: payment });
        return true;
    }

    const payDetailMatch = pathname.match(/^\/api\/v1\/purchase\/payment\/([^/]+)$/);
    if (payDetailMatch) {
        const pay = state.purchasePayments.find((p) => p.uid === payDetailMatch[1]);
        if (!pay) return sendJson(res, 404, { status: "error", message: "Pembayaran tidak ditemukan." }), true;
        if (req.method === "GET") return sendJson(res, 200, { status: "success", data: pay }), true;
        if (req.method === "DELETE") {
            const body = await readBody(req);
            pay.status = "void";
            pay.alasan_void = body?.alasan || null;
            const rec = state.receivings.find((r) => r.uid === pay.referensi_uid);
            if (rec) recomputeReceivingDebt(rec);
            return sendJson(res, 200, { status: "success", data: pay }), true;
        }
    }

    // ─── Returns ────────────────────────────────────────────────────────────
    if (pathname === "/api/v1/purchase/return/bulk" && req.method === "POST") {
        const body = await readBody(req);
        const rec = state.receivings.find((r) => r.uid === (body.stock_receiving_uid || body.receiving_uid));
        const uid = nextId("ret");
        const items = (body.items || []).map((it, idx) => ({
            uid: `${uid}-i-${idx + 1}`,
            product_uid: it.product_uid,
            product: hydrateProduct(it.product_uid),
            kuantitas: Number(it.kuantitas || 0),
            harga_beli: Number(it.harga_beli || 0),
            alasan: it.alasan || "damaged",
        }));
        const total = items.reduce((s, i) => s + i.kuantitas * i.harga_beli, 0);
        const ret = {
            uid,
            nomor_retur: `RET-202612-${String(state.wave4Counter).padStart(3, "0")}`,
            stock_receiving_uid: rec?.uid || body.receiving_uid || null,
            receiving_uid: rec?.uid || body.receiving_uid || null,
            stock_receiving: rec || null,
            supplier_uid: body.supplier_uid,
            supplier: hydrateSupplier(body.supplier_uid),
            status: body.status || "completed",
            resolution_type: body.resolution_type || "credit",
            total_nominal: total,
            catatan: body.catatan || null,
            created_at: new Date().toISOString(),
            items,
        };
        state.purchaseReturns.unshift(ret);
        if (rec) recomputeReceivingDebt(rec);
        sendJson(res, 201, { status: "success", message: "Retur berhasil diproses.", data: ret });
        return true;
    }

    if (pathname === "/api/v1/purchase/return" && req.method === "GET") {
        sendJson(res, 200, { status: "success", ...paginate(state.purchaseReturns, reqUrl.searchParams) });
        return true;
    }

    return false;
}
