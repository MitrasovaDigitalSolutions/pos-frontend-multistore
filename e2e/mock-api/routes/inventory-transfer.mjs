import { paginate, readBody, sendJson } from "../helpers.mjs";
import { state } from "../state.mjs";

function nextId(prefix) {
    state.wave4Counter += 1;
    return `${prefix}-${state.wave4Counter}`;
}

function hydrateProduct(uid) {
    return state.products.find((p) => p.uid === uid) || null;
}

function hydrateStore(uid) {
    return state.storesList.find((s) => s.uid === uid) || null;
}

function buildOpnameSummary(items) {
    let match = 0;
    let positive = 0;
    let negative = 0;
    for (const it of items) {
        const diff = Number(it.stok_fisik || 0) - Number(it.stok_sistem || 0);
        if (diff === 0) match += 1;
        else if (diff > 0) positive += 1;
        else negative += 1;
    }
    return { total_count: items.length, match_count: match, positive_count: positive, negative_count: negative };
}

export async function handleInventoryTransferRoutes(req, res, pathname, reqUrl) {
    const activeStoreUid = req.headers["x-store-uid"] || "store-1";

    // ─── Stock Movements & Adjustment ───────────────────────────────────────
    if (pathname === "/api/v1/inventory/movements" && req.method === "GET") {
        const search = (reqUrl.searchParams.get("search") || "").toLowerCase();
        const tipe = reqUrl.searchParams.get("tipe");
        const filtered = state.stockMovements.filter((m) => {
            if (tipe && tipe !== "all" && m.tipe !== tipe) return false;
            if (search && !(m.product?.nama || "").toLowerCase().includes(search) && !(m.alasan || "").toLowerCase().includes(search)) return false;
            return true;
        });
        sendJson(res, 200, { status: "success", ...paginate(filtered, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/inventory/adjustment" && req.method === "POST") {
        const body = await readBody(req);
        const prod = hydrateProduct(body.product_uid);
        if (!prod) return sendJson(res, 404, { status: "error", message: "Produk tidak ditemukan." }), true;
        const delta = Number(body.kuantitas || 0);
        const before = Number(prod.stok || 0);
        prod.stok = before + delta;
        const mv = {
            uid: nextId("mv"),
            product_uid: prod.uid,
            product: { uid: prod.uid, nama: prod.nama, barcode: prod.barcode },
            tipe: "adjustment",
            kuantitas: delta,
            stok_sebelum: before,
            stok_sesudah: prod.stok,
            alasan: body.alasan || "Penyesuaian manual",
            user: { name: "Miset Owner" },
            created_at: new Date().toISOString(),
        };
        state.stockMovements.unshift(mv);
        sendJson(res, 200, { status: "success", message: "Stok disesuaikan.", data: mv });
        return true;
    }

    // ─── Stock Opname ───────────────────────────────────────────────────────
    if (pathname === "/api/v1/inventory/opname" && req.method === "GET") {
        sendJson(res, 200, { status: "success", ...paginate(state.opnames, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/inventory/opname" && req.method === "POST") {
        const body = await readBody(req);
        const uid = nextId("opn");
        const op = {
            uid,
            nomor_opname: `OPN-202612-${String(state.wave4Counter).padStart(3, "0")}`,
            status: "draft",
            catatan: body.catatan || "Opname Baru",
            items_count: 0,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            user: { name: "Miset Owner" },
        };
        state.opnames.unshift(op);
        state.opnameItems[uid] = [];
        sendJson(res, 201, { status: "success", data: op });
        return true;
    }

    const opScanMatch = pathname.match(/^\/api\/v1\/inventory\/opname\/([^/]+)\/scan$/);
    if (opScanMatch && req.method === "POST") {
        const opUid = opScanMatch[1];
        const body = await readBody(req);
        const prod = state.products.find((p) => p.barcode === body.barcode) || state.products[4];
        const list = state.opnameItems[opUid] || [];
        let existing = list.find((i) => i.product_uid === prod.uid);
        if (existing) {
            existing.stok_fisik = Number(existing.stok_fisik || 0) + 1;
            existing.selisih = existing.stok_fisik - Number(existing.stok_sistem || 0);
        } else {
            existing = {
                uid: nextId("opni"),
                product_uid: prod.uid,
                product: prod,
                nama: prod.nama,
                barcode: prod.barcode,
                stok_sistem: Number(prod.stok || 0),
                stok_fisik: 1,
                selisih: 1 - Number(prod.stok || 0),
                alasan: null,
            };
            list.unshift(existing);
        }
        state.opnameItems[opUid] = list;
        const op = state.opnames.find((o) => o.uid === opUid);
        if (op) op.items_count = list.length;
        sendJson(res, 200, { status: "success", data: existing });
        return true;
    }

    const opItemMatch = pathname.match(/^\/api\/v1\/inventory\/opname\/([^/]+)\/items\/([^/]+)$/);
    if (opItemMatch) {
        const [, opUid, itemUid] = opItemMatch;
        const list = state.opnameItems[opUid] || [];
        const idx = list.findIndex((i) => i.uid === itemUid);
        if (idx === -1) return sendJson(res, 404, { status: "error", message: "Item opname tidak ditemukan." }), true;
        if (req.method === "PUT" || req.method === "PATCH") {
            const body = await readBody(req);
            const updated = { ...list[idx], ...body };
            updated.selisih = Number(updated.stok_fisik || 0) - Number(updated.stok_sistem || 0);
            list[idx] = updated;
            sendJson(res, 200, { status: "success", data: updated });
            return true;
        }
        if (req.method === "DELETE") {
            list.splice(idx, 1);
            sendJson(res, 200, { status: "success", message: "Item dihapus." });
            return true;
        }
    }

    const opItemsMatch = pathname.match(/^\/api\/v1\/inventory\/opname\/([^/]+)\/items$/);
    if (opItemsMatch && req.method === "GET") {
        const list = state.opnameItems[opItemsMatch[1]] || [];
        const paged = paginate(list, reqUrl.searchParams);
        sendJson(res, 200, { status: "success", ...paged, summary: buildOpnameSummary(list) });
        return true;
    }

    const opFinalizeMatch = pathname.match(/^\/api\/v1\/inventory\/opname\/([^/]+)\/finalize$/);
    if (opFinalizeMatch && req.method === "POST") {
        const op = state.opnames.find((o) => o.uid === opFinalizeMatch[1]);
        if (!op) return sendJson(res, 404, { status: "error", message: "Opname tidak ditemukan." }), true;
        op.status = "completed";
        for (const it of state.opnameItems[op.uid] || []) {
            const prod = hydrateProduct(it.product_uid);
            const before = Number(prod?.stok ?? it.stok_sistem ?? 0);
            const after = Number(it.stok_fisik || 0);
            if (prod) prod.stok = after;
            state.stockMovements.unshift({
                uid: nextId("mv"),
                product_uid: it.product_uid,
                product: { uid: it.product_uid, nama: it.nama, barcode: it.barcode },
                tipe: "opname",
                kuantitas: after - before,
                stok_sebelum: before,
                stok_sesudah: after,
                alasan: `Finalisasi ${op.nomor_opname}`,
                user: { name: "Miset Owner" },
                created_at: new Date().toISOString(),
            });
        }
        sendJson(res, 200, { status: "success", data: op });
        return true;
    }

    const opDetailMatch = pathname.match(/^\/api\/v1\/inventory\/opname\/([^/]+)$/);
    if (opDetailMatch && req.method === "GET") {
        const op = state.opnames.find((o) => o.uid === opDetailMatch[1]);
        if (!op) return sendJson(res, 404, { status: "error", message: "Opname tidak ditemukan." }), true;
        sendJson(res, 200, { status: "success", data: op });
        return true;
    }

    // ─── Request Transfer ───────────────────────────────────────────────────
    if (pathname === "/api/v1/request-transfer" && req.method === "POST") {
        const body = await readBody(req);
        const uid = nextId("reqsum");
        const dest = hydrateStore(body.request_to) || state.storesList[0];
        const reqStore = hydrateStore(activeStoreUid) || state.storesList[1] || state.storesList[0];
        const items = (body.items || []).map((it) => {
            const prod = hydrateProduct(it.product_uid);
            const qty = Number(it.kuantitas || 0);
            const stok = Number(prod?.stok || 0);
            return {
                product_uid: it.product_uid,
                nama: prod?.nama || it.product_uid,
                barcode: prod?.barcode || null,
                kuantitas: qty,
                stok_sumber: stok,
                cukup: stok >= qty,
                harga_beli: Number(prod?.harga_beli || 0),
            };
        });
        const doc = {
            summary_uid: uid,
            uid,
            request_to: dest.uid,
            request_to_nama: dest.nama,
            store_uid: reqStore.uid,
            store_nama: reqStore.nama,
            supplier_uid: body.supplier_uid || null,
            supplier_nama: state.suppliers.find((s) => s.uid === body.supplier_uid)?.nama || null,
            status: "pending",
            total_items: items.length,
            total_item_lines: items.length,
            total_qty: items.reduce((s, i) => s + i.kuantitas, 0),
            total_requests: 1,
            request_count: 1,
            tanggal_request_terakhir: new Date().toISOString(),
            created_at: new Date().toISOString(),
            catatan: body.catatan || null,
            items,
            requests: [
                {
                    uid: `${uid}-r1`,
                    store_uid: reqStore.uid,
                    store_nama: reqStore.nama,
                    catatan: body.catatan || null,
                    status: "pending",
                    created_at: new Date().toISOString(),
                    items,
                },
            ],
        };
        state.requestTransfers.unshift(doc);
        sendJson(res, 201, { status: "success", data: doc });
        return true;
    }

    if ((pathname === "/api/v1/request-transfer/outgoing" || pathname === "/api/v1/request-transfer/incoming") && req.method === "GET") {
        sendJson(res, 200, { status: "success", ...paginate(state.requestTransfers, reqUrl.searchParams) });
        return true;
    }

    const reqActionMatch = pathname.match(/^\/api\/v1\/request-transfer\/summary\/([^/]+)\/(reject|send|order)$/);
    if (reqActionMatch && req.method === "POST") {
        const doc = state.requestTransfers.find((r) => r.summary_uid === reqActionMatch[1]);
        if (!doc) return sendJson(res, 404, { status: "error", message: "Request tidak ditemukan." }), true;
        const action = reqActionMatch[2];
        if (action === "reject") {
            doc.status = "rejected";
        } else if (action === "send") {
            doc.status = "sent";
            const trfUid = nextId("trf");
            state.stockTransfers.unshift({
                uid: trfUid,
                nomor_transfer: `TRF-202612-${String(state.wave4Counter).padStart(3, "0")}`,
                store_uid_source: doc.request_to,
                store_uid_destination: doc.store_uid,
                source_store: hydrateStore(doc.request_to),
                destination_store: hydrateStore(doc.store_uid),
                tipe_transfer: "reguler",
                status: "draft",
                status_penerimaan: "pending",
                catatan: `Dari request ${doc.summary_uid}`,
                created_at: new Date().toISOString(),
                items: doc.items.map((it, idx) => ({
                    uid: `${trfUid}-i-${idx + 1}`,
                    product_uid: it.product_uid,
                    product: hydrateProduct(it.product_uid),
                    kuantitas: it.kuantitas,
                    kuantitas_diterima: null,
                    status: null,
                })),
            });
        }
        sendJson(res, 200, { status: "success", data: doc });
        return true;
    }

    const reqDetailMatch = pathname.match(/^\/api\/v1\/request-transfer\/summary\/([^/]+)$/);
    if (reqDetailMatch && req.method === "GET") {
        const doc = state.requestTransfers.find((r) => r.summary_uid === reqDetailMatch[1]);
        if (!doc) return sendJson(res, 404, { status: "error", message: "Request tidak ditemukan." }), true;
        sendJson(res, 200, { status: "success", data: doc });
        return true;
    }

    // ─── Stock Transfers ────────────────────────────────────────────────────
    if (pathname === "/api/v1/inventory/stock-transfers" && req.method === "POST") {
        const body = await readBody(req);
        const uid = nextId("trf");
        const src = hydrateStore(activeStoreUid) || state.storesList[0];
        const dst = hydrateStore(body.store_uid_destination) || state.storesList[1];
        const trf = {
            uid,
            nomor_transfer: `TRF-202612-${String(state.wave4Counter).padStart(3, "0")}`,
            store_uid_source: src.uid,
            store_uid_destination: dst.uid,
            source_store: src,
            destination_store: dst,
            tipe_transfer: body.tipe_transfer || "reguler",
            status: "draft",
            status_penerimaan: "pending",
            catatan: body.catatan || null,
            created_at: new Date().toISOString(),
            items: (body.items || []).map((it, idx) => {
                const prod = hydrateProduct(it.product_uid);
                const retail = Number(prod?.harga_jual || prod?.harga || 0);
                const tipeKomisi = it.tipe_komisi || "percentage";
                const nilaiKomisi = Number(it.nilai_komisi || 0);
                const nominalKomisi = tipeKomisi === "percentage" ? (retail * nilaiKomisi) / 100 : nilaiKomisi;
                const pasok = Math.max(0, retail - nominalKomisi);
                return {
                    uid: `${uid}-i-${idx + 1}`,
                    product_uid: it.product_uid,
                    product: prod,
                    kuantitas: Number(it.kuantitas || 0),
                    kuantitas_diterima: null,
                    status: null,
                    tipe_komisi: tipeKomisi,
                    nilai_komisi: nilaiKomisi,
                    nominal_komisi: nominalKomisi,
                    harga_pasok_pusat: pasok,
                    harga_jual_pusat: retail,
                };
            }),
        };
        state.stockTransfers.unshift(trf);
        sendJson(res, 201, { status: "success", data: trf });
        return true;
    }

    if (
        (pathname === "/api/v1/inventory/stock-transfers" ||
            pathname === "/api/v1/inventory/stock-transfers/incoming" ||
            pathname === "/api/v1/inventory/stock-transfers/validations") &&
        req.method === "GET"
    ) {
        let list = state.stockTransfers;
        if (pathname.endsWith("/validations")) {
            list = list.filter((t) => t.status === "menunggu_validasi");
        }
        sendJson(res, 200, { status: "success", ...paginate(list, reqUrl.searchParams) });
        return true;
    }

    const trfReceiveMatch = pathname.match(/^\/api\/v1\/inventory\/stock-transfers\/([^/]+)\/items\/([^/]+)\/receive$/);
    if (trfReceiveMatch && req.method === "POST") {
        const [, trfUid, itemUid] = trfReceiveMatch;
        const trf = state.stockTransfers.find((t) => t.uid === trfUid);
        if (!trf) return sendJson(res, 404, { status: "error", message: "Transfer tidak ditemukan." }), true;
        const item = trf.items.find((i) => i.uid === itemUid);
        if (!item) return sendJson(res, 404, { status: "error", message: "Item transfer tidak ditemukan." }), true;
        const body = await readBody(req);
        item.status = body.status || "received";
        item.kuantitas_diterima = Number(body.kuantitas_diterima ?? item.kuantitas);
        item.jenis_selisih = body.jenis_selisih || null;
        item.keterangan = body.keterangan || null;
        const allProcessed = trf.items.every((i) => i.status !== null && i.status !== undefined);
        if (allProcessed) {
            const hasDiff = trf.items.some((i) => i.status === "rejected" || Number(i.kuantitas_diterima) !== Number(i.kuantitas));
            trf.status = hasDiff ? "menunggu_validasi" : "finish";
            trf.status_penerimaan = hasDiff ? "partially_received" : "received";
        }
        sendJson(res, 200, { status: "success", data: trf });
        return true;
    }

    const trfValidateMatch = pathname.match(/^\/api\/v1\/inventory\/stock-transfers\/([^/]+)\/items\/([^/]+)\/validate$/);
    if (trfValidateMatch && req.method === "POST") {
        const [, trfUid, itemUid] = trfValidateMatch;
        const trf = state.stockTransfers.find((t) => t.uid === trfUid);
        if (!trf) return sendJson(res, 404, { status: "error", message: "Transfer tidak ditemukan." }), true;
        const item = trf.items.find((i) => i.uid === itemUid);
        if (!item) return sendJson(res, 404, { status: "error", message: "Item transfer tidak ditemukan." }), true;
        const body = await readBody(req);
        item.jenis_validasi = body.jenis || "retur";
        item.kuantitas_return = body.kuantitas_return ?? Math.max(0, Number(item.kuantitas) - Number(item.kuantitas_diterima || 0));
        item.validated_at = new Date().toISOString();
        const allValidated = trf.items.every(
            (i) => (Number(i.kuantitas_diterima) === Number(i.kuantitas) && i.status === "received") || Boolean(i.validated_at),
        );
        if (allValidated) {
            trf.status = "finish";
            trf.status_penerimaan = "received";
        }
        sendJson(res, 200, { status: "success", data: trf });
        return true;
    }

    const trfActionMatch = pathname.match(/^\/api\/v1\/inventory\/stock-transfers\/([^/]+)\/(finalize|cancel)$/);
    if (trfActionMatch && req.method === "POST") {
        const trf = state.stockTransfers.find((t) => t.uid === trfActionMatch[1]);
        if (!trf) return sendJson(res, 404, { status: "error", message: "Transfer tidak ditemukan." }), true;
        trf.status = trfActionMatch[2] === "finalize" ? "sent" : "cancelled";
        sendJson(res, 200, { status: "success", data: trf });
        return true;
    }

    const trfDetailMatch = pathname.match(/^\/api\/v1\/inventory\/stock-transfers\/([^/]+)$/);
    if (trfDetailMatch && req.method === "GET") {
        const trf = state.stockTransfers.find((t) => t.uid === trfDetailMatch[1]);
        if (!trf) return sendJson(res, 404, { status: "error", message: "Transfer tidak ditemukan." }), true;
        sendJson(res, 200, { status: "success", data: trf });
        return true;
    }

    return false;
}
