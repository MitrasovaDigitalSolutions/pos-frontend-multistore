import { paginate, readBody, readFormOrJson, sendJson } from "../helpers.mjs";
import { STORE_BRANCH, STORE_HQ, getAuthUser, state } from "../state.mjs";

function nextId(prefix) {
    state.wave5Counter += 1;
    return `${prefix}-${state.wave5Counter}`;
}

function hydrateSupplier(uid) {
    return state.suppliers.find((s) => s.uid === uid) || state.suppliers[0] || null;
}

function hydrateProduct(uid) {
    return state.products.find((p) => p.uid === uid) || null;
}

function buildUnsettledSummary() {
    const unsettled = state.unsettledRemittanceItems.filter((i) => i.remittance_status === "unsettled");
    const totalOmzet = unsettled.reduce((s, i) => s + Number(i.subtotal || 0), 0);
    const totalKomisi = unsettled.reduce((s, i) => s + Number(i.fee_komisi_toko || 0), 0);
    const totalWajibSetor = unsettled.reduce((s, i) => s + Number(i.wajib_setor || 0), 0);
    return {
        total_omzet: totalOmzet,
        total_fee_komisi: totalKomisi,
        total_wajib_setor: totalWajibSetor,
        items_count: unsettled.length,
        unsettled_gross_sales: totalOmzet,
        unsettled_commission: totalKomisi,
        unsettled_net_payable: totalWajibSetor,
        total_items_count: unsettled.length,
        items: unsettled,
    };
}

export async function handleConsignmentRemittanceRoutes(req, res, pathname, reqUrl) {
    const user = getAuthUser(req);

    // ─── Consignment ────────────────────────────────────────────────────────
    if (pathname === "/api/v1/consignment/receiving/compare-prices" && req.method === "POST") {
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
                harga_jual_lama: jualLama,
                margin_lama: marginLama,
                harga_jual_saran: Math.round(baru * (1 + marginLama / 100)),
                selisih_harga_beli: baru - lama,
                perlu_alert: false,
                harga_beli_avg: Math.round((lama + baru) / 2),
                harga_jual_saran_avg: Math.round(((lama + baru) / 2) * (1 + marginLama / 100)),
            };
        });
        sendJson(res, 200, { status: "success", data: results });
        return true;
    }

    if (pathname === "/api/v1/consignment/receiving/scan" && req.method === "POST") {
        const body = await readBody(req);
        const barcode = String(body.barcode || "").toLowerCase();
        const prod = state.products.find((p) => (p.barcode || "").toLowerCase() === barcode) || state.products[4];
        sendJson(res, 200, {
            status: "success",
            data: {
                product_uid: prod.uid,
                nama: prod.nama,
                barcode: prod.barcode,
                harga_beli: prod.harga_beli || 0,
                harga_jual: prod.harga_jual || prod.harga || 0,
                margin: 20,
            },
        });
        return true;
    }

    if ((pathname === "/api/v1/consignment/receiving" || pathname === "/api/v1/consignment/receiving/bulk") && req.method === "POST") {
        const body = await readBody(req);
        const uid = nextId("cns");
        const supplier = hydrateSupplier(body.supplier_uid);
        const isBulk = pathname.endsWith("/bulk");
        const items = (body.items || []).map((it, idx) => {
            const prod = hydrateProduct(it.product_uid);
            const qty = Number(it.kuantitas || 0);
            const price = Number(it.harga_beli || 0);
            return {
                uid: `${uid}-i-${idx + 1}`,
                consignment_receiving_uid: uid,
                product_uid: it.product_uid,
                kuantitas: qty,
                harga_beli: price,
                update_harga_jual: Boolean(it.update_harga_jual),
                harga_jual_baru: it.harga_jual_baru ?? null,
                margin_baru: it.margin_baru ?? null,
                qty_terjual: 0,
                qty_diretur: 0,
                sisa: qty,
                product: prod,
            };
        });
        const total = items.reduce((s, i) => s + i.kuantitas * i.harga_beli, 0);
        const rec = {
            uid,
            store_uid: STORE_HQ.uid,
            user_uid: user.uid,
            nomor_konsinyasi: `CNS-202612-${String(state.wave5Counter).padStart(3, "0")}`,
            supplier_uid: body.supplier_uid || supplier?.uid || null,
            supplier: body.supplier || supplier?.nama || "Supplier",
            supplier_relationship: supplier,
            tanggal_terima: body.tanggal_terima || new Date().toISOString().slice(0, 10),
            tanggal_jatuh_tempo: body.tanggal_jatuh_tempo || null,
            catatan: body.catatan || null,
            status: isBulk ? "completed" : "draft",
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            sisa_hutang: isBulk ? total : 0,
            sisa_titipan: items.reduce((s, i) => s + i.sisa, 0),
            user: { uid: user.uid, nama: user.name },
            items,
            payments: [],
        };
        state.consignments.unshift(rec);
        sendJson(res, 201, { status: "success", message: "Konsinyasi berhasil disimpan.", data: rec });
        return true;
    }

    if (pathname === "/api/v1/consignment/receiving" && req.method === "GET") {
        const search = (reqUrl.searchParams.get("search") || "").toLowerCase();
        const status = reqUrl.searchParams.get("status");
        const filtered = state.consignments.filter((c) => {
            if (search && !c.nomor_konsinyasi.toLowerCase().includes(search) && !(c.supplier || "").toLowerCase().includes(search)) return false;
            if (status && status !== "all" && c.status !== status) return false;
            return true;
        });
        sendJson(res, 200, { status: "success", ...paginate(filtered, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/consignment/payment" && req.method === "GET") {
        const list = state.consignments.filter((c) => c.status === "completed" || c.status === "closed");
        sendJson(res, 200, { status: "success", ...paginate(list, reqUrl.searchParams) });
        return true;
    }

    const cnsReturnableMatch = pathname.match(/^\/api\/v1\/consignment\/receiving\/([^/]+)\/returnable-items$/);
    if (cnsReturnableMatch && req.method === "GET") {
        const rec = state.consignments.find((c) => c.uid === cnsReturnableMatch[1]);
        const data = (rec?.items || []).map((i) => ({
            uid: i.uid,
            product_uid: i.product_uid,
            nama: i.product?.nama || "Produk",
            kuantitas: i.kuantitas,
            qty_terjual: i.qty_terjual || 0,
            qty_diretur: i.qty_diretur || 0,
            sisa: i.sisa ?? i.kuantitas,
            harga_beli: i.harga_beli,
        }));
        sendJson(res, 200, { status: "success", data });
        return true;
    }

    const cnsActionMatch = pathname.match(/^\/api\/v1\/consignment\/receiving\/([^/]+)\/(complete|void|payment)$/);
    if (cnsActionMatch && req.method === "POST") {
        const rec = state.consignments.find((c) => c.uid === cnsActionMatch[1]);
        if (!rec) return sendJson(res, 404, { status: "error", message: "Konsinyasi tidak ditemukan." }), true;
        const action = cnsActionMatch[2];
        if (action === "complete") {
            rec.status = "completed";
            rec.sisa_hutang = (rec.items || []).reduce((s, i) => s + Number(i.kuantitas || 0) * Number(i.harga_beli || 0), 0);
            sendJson(res, 200, { status: "success", message: "Konsinyasi berhasil difinalisasi.", data: rec });
            return true;
        }
        if (action === "void") {
            rec.status = "void";
            rec.voided_at = new Date().toISOString();
            sendJson(res, 200, { status: "success", message: "Konsinyasi berhasil di-void.", data: rec });
            return true;
        }
        if (action === "payment") {
            const body = await readBody(req);
            const amt = Number(body.jumlah_bayar || 0);
            if (amt > Number(rec.sisa_hutang || 0)) {
                sendJson(res, 422, { status: "error", message: "Nominal melebihi sisa hutang." });
                return true;
            }
            const acc = state.cashAccounts.find((a) => a.uid === body.cash_account_uid);
            if (acc) acc.saldo = Math.max(0, Number(acc.saldo || 0) - amt);
            const pay = {
                uid: nextId("cnspay"),
                store_uid: STORE_HQ.uid,
                user_uid: user.uid,
                nomor_pembayaran: `CNSP-${String(state.wave5Counter).padStart(3, "0")}`,
                consignment_receiving_uid: rec.uid,
                jumlah_bayar: amt,
                cash_account_uid: body.cash_account_uid,
                metode_pembayaran: acc?.tipe === "bank" ? "transfer" : "cash",
                tanggal_bayar: body.tanggal_bayar || new Date().toISOString().slice(0, 10),
                catatan: body.catatan || null,
                status: "completed",
                created_at: new Date().toISOString(),
                cashAccount: acc ? { uid: acc.uid, nama: acc.nama, tipe: acc.tipe } : undefined,
            };
            rec.payments = [pay, ...(rec.payments || [])];
            rec.sisa_hutang = Math.max(0, Number(rec.sisa_hutang || 0) - amt);
            if (rec.sisa_hutang === 0) rec.status = "closed";
            state.consignmentPayments.unshift(pay);
            sendJson(res, 201, { status: "success", message: "Pembayaran konsinyasi berhasil dicatat.", data: pay });
            return true;
        }
    }

    const cnsDetailMatch = pathname.match(/^\/api\/v1\/consignment\/receiving\/([^/]+)$/);
    if (cnsDetailMatch) {
        const idx = state.consignments.findIndex((c) => c.uid === cnsDetailMatch[1]);
        if (idx === -1) return sendJson(res, 404, { status: "error", message: "Konsinyasi tidak ditemukan." }), true;
        if (req.method === "GET") return sendJson(res, 200, { status: "success", data: state.consignments[idx] }), true;
        if (req.method === "PUT") {
            const body = await readBody(req);
            state.consignments[idx] = { ...state.consignments[idx], ...body, updated_at: new Date().toISOString() };
            return sendJson(res, 200, { status: "success", message: "Konsinyasi diperbarui.", data: state.consignments[idx] }), true;
        }
        if (req.method === "DELETE") {
            state.consignments.splice(idx, 1);
            return sendJson(res, 200, { status: "success", message: "Draft konsinyasi dihapus." }), true;
        }
    }

    // ─── Store Remittances ──────────────────────────────────────────────────
    if (pathname === "/api/v1/store-remittances/unsettled" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: buildUnsettledSummary() });
        return true;
    }

    if (pathname === "/api/v1/store-remittances/unsettled-items" && req.method === "GET") {
        const unsettled = state.unsettledRemittanceItems.filter((i) => i.remittance_status === "unsettled");
        sendJson(res, 200, { status: "success", ...paginate(unsettled, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/store-remittances/consignment-stock" && req.method === "GET") {
        sendJson(res, 200, { status: "success", ...paginate(state.consignmentStock, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/store-remittances" && req.method === "GET") {
        const status = reqUrl.searchParams.get("status");
        const filtered = state.storeRemittances.filter((r) => {
            if (status && status !== "all" && r.status !== status) return false;
            return true;
        });
        sendJson(res, 200, { status: "success", ...paginate(filtered, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/store-remittances" && req.method === "POST") {
        const body = await readFormOrJson(req);
        let saleItemUids = [];
        if (Array.isArray(body.sale_item_uids)) {
            saleItemUids = body.sale_item_uids;
        } else {
            for (const [k, v] of Object.entries(body)) {
                if (k.startsWith("sale_item_uids[") && v) saleItemUids.push(v);
            }
        }
        const selectedItems = state.unsettledRemittanceItems.filter((i) =>
            saleItemUids.length > 0 ? saleItemUids.includes(i.uid) : i.remittance_status === "unsettled"
        );
        const totalOmzet = selectedItems.reduce((s, i) => s + Number(i.subtotal || 0), 0);
        const totalKomisi = selectedItems.reduce((s, i) => s + Number(i.fee_komisi_toko || 0), 0);
        const totalWajibSetor = selectedItems.reduce((s, i) => s + Number(i.wajib_setor || 0), 0);
        const srcAcc = state.cashAccounts.find((a) => a.uid === body.cash_account_source_uid) || state.cashAccounts[0];
        const destAcc = state.cashAccounts.find((a) => a.uid === body.cash_account_dest_uid) || state.cashAccounts[2] || state.cashAccounts[0];
        const nominal = Number(body.nominal_disetor || totalWajibSetor);
        const uid = nextId("rmt");
        const remittance = {
            uid,
            nomor_remittance: `RMT-202612-${String(state.wave5Counter).padStart(3, "0")}`,
            nomor_setoran: `RMT-202612-${String(state.wave5Counter).padStart(3, "0")}`,
            store_uid: STORE_BRANCH.uid,
            store_uid_source: STORE_BRANCH.uid,
            store_source_nama: STORE_BRANCH.nama,
            store_uid_dest: STORE_HQ.uid,
            store_destination_nama: STORE_HQ.nama,
            user_uid: user.uid,
            total_omzet: totalOmzet,
            total_omzet_kotor: totalOmzet,
            total_fee_komisi: totalKomisi,
            total_fee_cabang: totalKomisi,
            total_wajib_setor: totalWajibSetor,
            nominal_disetor: nominal,
            cash_account_source_uid: srcAcc.uid,
            cash_account_source_nama: srcAcc.nama,
            cash_account_dest_uid: destAcc?.uid || null,
            cash_account_dest_nama: destAcc?.nama || null,
            status: "pending",
            catatan: body.catatan || null,
            alasan_penolakan: null,
            user_submit_nama: user.name,
            user_verify_nama: null,
            verified_at: null,
            items_count: selectedItems.length,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            store: { uid: STORE_BRANCH.uid, nama: STORE_BRANCH.nama, is_central: false },
            destination_store: { uid: STORE_HQ.uid, nama: STORE_HQ.nama, is_central: true },
            user: { uid: user.uid, name: user.name },
            source_cash_account: { uid: srcAcc.uid, nama: srcAcc.nama },
            destination_cash_account: destAcc ? { uid: destAcc.uid, nama: destAcc.nama } : null,
            items: selectedItems.map((it) => ({
                uid: nextId("rmti"),
                store_remittance_uid: uid,
                sale_item_uid: it.uid,
                nominal_pasok: it.wajib_setor,
                nominal_komisi: it.fee_komisi_toko,
                sale_item: it,
            })),
        };
        selectedItems.forEach((it) => {
            it.remittance_status = "pending_remittance";
            it.store_remittance_uid = uid;
        });
        state.storeRemittances.unshift(remittance);
        sendJson(res, 201, { status: "success", message: "Setoran cabang berhasil diajukan.", data: remittance });
        return true;
    }

    const rmtActionMatch = pathname.match(/^\/api\/v1\/store-remittances\/([^/]+)\/(verify|reject)$/);
    if (rmtActionMatch && req.method === "POST") {
        const rmt = state.storeRemittances.find((r) => r.uid === rmtActionMatch[1]);
        if (!rmt) return sendJson(res, 404, { status: "error", message: "Setoran tidak ditemukan." }), true;
        const action = rmtActionMatch[2];
        if (action === "verify") {
            rmt.status = "verified";
            rmt.verified_by = user.uid;
            rmt.user_verify_nama = user.name;
            rmt.verified_at = new Date().toISOString();
            const destAcc = state.cashAccounts.find((a) => a.uid === rmt.cash_account_dest_uid);
            if (destAcc) destAcc.saldo = Number(destAcc.saldo || 0) + Number(rmt.nominal_disetor || 0);
            state.unsettledRemittanceItems.forEach((it) => {
                if (it.store_remittance_uid === rmt.uid) it.remittance_status = "remitted";
            });
            state.cashFlow.unshift({
                uid: nextId("cf"),
                cash_account_uid: rmt.cash_account_dest_uid || "cash-main",
                amount: rmt.nominal_disetor,
                tipe: "debit",
                kategori: "Setoran Konsinyasi Cabang",
                catatan: `Verifikasi ${rmt.nomor_remittance}`,
                store_remittance_uid: rmt.uid,
                created_at: new Date().toISOString(),
                user: { uid: user.uid, name: user.name },
            });
            sendJson(res, 200, { status: "success", message: "Setoran berhasil diverifikasi.", data: rmt });
            return true;
        }
        if (action === "reject") {
            const body = await readBody(req);
            rmt.status = "rejected";
            rmt.alasan_penolakan = String(body.alasan || "").trim();
            state.unsettledRemittanceItems.forEach((it) => {
                if (it.store_remittance_uid === rmt.uid) {
                    it.remittance_status = "unsettled";
                    it.store_remittance_uid = null;
                }
            });
            sendJson(res, 200, { status: "success", message: "Setoran ditolak.", data: rmt });
            return true;
        }
    }

    const rmtDetailMatch = pathname.match(/^\/api\/v1\/store-remittances\/([^/]+)$/);
    if (rmtDetailMatch && req.method === "GET") {
        const rmt = state.storeRemittances.find((r) => r.uid === rmtDetailMatch[1]);
        if (!rmt) return sendJson(res, 404, { status: "error", message: "Setoran tidak ditemukan." }), true;
        sendJson(res, 200, { status: "success", data: rmt });
        return true;
    }

    return false;
}
