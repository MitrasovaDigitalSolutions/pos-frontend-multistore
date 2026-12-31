import { readBody, sendJson } from "../helpers.mjs";
import { state } from "../state.mjs";

export async function handlePharmacyRoutes(req, res, pathname, reqUrl) {
    // ─── Product Batches ─────────────────────────────────────────────────────
    const batchesMatch = pathname.match(/^\/api\/v1\/pharmacy\/products\/([^/]+)\/batches$/);
    if (batchesMatch) {
        const productUid = decodeURIComponent(batchesMatch[1]);
        if (!state.pharmacyBatches[productUid]) {
            state.pharmacyBatches[productUid] = [];
        }
        if (req.method === "GET") {
            const statusFilter = reqUrl.searchParams.get("status");
            const list = state.pharmacyBatches[productUid].filter(
                (b) => !statusFilter || statusFilter === "all" || b.status === statusFilter
            );
            sendJson(res, 200, { status: "success", message: "", data: list });
            return true;
        }
        if (req.method === "POST") {
            const body = await readBody(req);
            const uid = `b-new-${state.wave7Counter++}`;
            const stock = Number(body.stock ?? body.current_stock ?? body.initial_stock ?? 0);
            const created = {
                uid,
                product_uid: productUid,
                batch_number: body.batch_number,
                expired_date: body.expired_date,
                initial_stock: Number(body.initial_stock ?? stock),
                current_stock: Number(body.current_stock ?? stock),
                buy_price: Number(body.buy_price ?? 0),
                status: body.status || "active",
            };
            state.pharmacyBatches[productUid].unshift(created);
            sendJson(res, 201, { status: "success", message: "Batch ditambahkan", data: created });
            return true;
        }
    }

    const batchUpdateMatch = pathname.match(/^\/api\/v1\/pharmacy\/batches\/([^/]+)$/);
    if (batchUpdateMatch && req.method === "PUT") {
        const batchUid = decodeURIComponent(batchUpdateMatch[1]);
        const body = await readBody(req);
        for (const list of Object.values(state.pharmacyBatches)) {
            const idx = list.findIndex((b) => b.uid === batchUid);
            if (idx !== -1) {
                list[idx] = { ...list[idx], ...body };
                sendJson(res, 200, { status: "success", message: "Batch diperbarui", data: list[idx] });
                return true;
            }
        }
        sendJson(res, 404, { status: "error", message: "Batch tidak ditemukan" });
        return true;
    }

    // ─── Multi-Satuan / Unit Conversion ──────────────────────────────────────
    const unitsMatch = pathname.match(/^\/api\/v1\/pharmacy\/products\/([^/]+)\/units$/);
    if (unitsMatch) {
        const productUid = decodeURIComponent(unitsMatch[1]);
        if (!state.pharmacyUnits[productUid]) {
            state.pharmacyUnits[productUid] = [];
        }
        if (req.method === "GET") {
            sendJson(res, 200, { status: "success", message: "", data: state.pharmacyUnits[productUid] });
            return true;
        }
        if (req.method === "POST") {
            const body = await readBody(req);
            const product = state.products.find((p) => p.uid === productUid);
            const created = {
                uid: `unit-conv-${state.wave7Counter++}`,
                product_uid: productUid,
                unit_name: body.unit_name,
                multiplier: Number(body.multiplier),
                selling_price:
                    body.selling_price === null || body.selling_price === undefined
                        ? null
                        : Number(body.selling_price),
                base_unit: product?.satuan || "tab",
                is_active: true,
            };
            state.pharmacyUnits[productUid].unshift(created);
            sendJson(res, 201, { status: "success", message: "Satuan ditambahkan", data: created });
            return true;
        }
    }

    const unitDeleteMatch = pathname.match(/^\/api\/v1\/pharmacy\/units\/([^/]+)$/);
    if (unitDeleteMatch && req.method === "DELETE") {
        const convUid = decodeURIComponent(unitDeleteMatch[1]);
        for (const [productUid, list] of Object.entries(state.pharmacyUnits)) {
            const idx = list.findIndex((u) => u.uid === convUid);
            if (idx !== -1) {
                const [removed] = list.splice(idx, 1);
                state.pharmacyUnits[productUid] = list;
                sendJson(res, 200, { status: "success", message: "Satuan dihapus", data: removed });
                return true;
            }
        }
        sendJson(res, 404, { status: "error", message: "Satuan tidak ditemukan" });
        return true;
    }

    // ─── Prescription History (MUST come before /prescriptions/:uid!) ────────
    if (pathname === "/api/v1/pharmacy/prescriptions/history" && req.method === "GET") {
        const search = (reqUrl.searchParams.get("search") || "").trim().toLowerCase();
        const page = Math.max(1, Number(reqUrl.searchParams.get("page") || 1));
        const perPage = Math.max(1, Number(reqUrl.searchParams.get("per_page") || 15));
        const filtered = state.pharmacyHistory.filter(
            (h) =>
                !search ||
                (h.nama_racikan || "").toLowerCase().includes(search) ||
                (h.aturan_pakai || "").toLowerCase().includes(search) ||
                (h.jenis_racikan || "").toLowerCase().includes(search)
        );
        const start = (page - 1) * perPage;
        const paged = filtered.slice(start, start + perPage);
        sendJson(res, 200, {
            status: "success",
            message: "",
            data: {
                data: paged,
                current_page: page,
                last_page: Math.max(1, Math.ceil(filtered.length / perPage)),
                per_page: perPage,
                total: filtered.length,
            },
        });
        return true;
    }

    // ─── Prescription Templates CRUD ─────────────────────────────────────────
    if (pathname === "/api/v1/pharmacy/prescriptions" && req.method === "GET") {
        const search = (reqUrl.searchParams.get("search") || "").trim().toLowerCase();
        const page = Math.max(1, Number(reqUrl.searchParams.get("page") || 1));
        const perPage = Math.max(1, Number(reqUrl.searchParams.get("per_page") || 15));
        const filtered = state.pharmacyTemplates.filter(
            (t) =>
                !search ||
                (t.nama_racikan || "").toLowerCase().includes(search) ||
                (t.aturan_pakai || "").toLowerCase().includes(search) ||
                (t.jenis_racikan || "").toLowerCase().includes(search)
        );
        const start = (page - 1) * perPage;
        const paged = filtered.slice(start, start + perPage);
        sendJson(res, 200, {
            status: "success",
            message: "",
            data: {
                data: paged,
                current_page: page,
                last_page: Math.max(1, Math.ceil(filtered.length / perPage)),
                per_page: perPage,
                total: filtered.length,
            },
        });
        return true;
    }

    if (pathname === "/api/v1/pharmacy/prescriptions" && req.method === "POST") {
        const body = await readBody(req);
        const uid = `tmpl-new-${state.wave7Counter++}`;
        const created = {
            uid,
            nama_racikan: body.nama_racikan,
            jenis_racikan: body.jenis_racikan || "puyer",
            aturan_pakai: body.aturan_pakai || null,
            tuslah_fee: Number(body.tuslah_fee || 0),
            embalase_fee: Number(body.embalase_fee || 0),
            ingredients: (body.ingredients || []).map((ing, idx) => {
                const prod = state.products.find((p) => p.uid === ing.product_uid);
                return {
                    uid: `${uid}-ing-${idx + 1}`,
                    product_uid: ing.product_uid,
                    nama_produk: ing.nama_produk || prod?.nama || "Obat",
                    kuantitas: Number(ing.kuantitas || 1),
                    dosis: ing.dosis || null,
                    product: prod
                        ? {
                              uid: prod.uid,
                              nama: prod.nama,
                              satuan: prod.satuan,
                              harga: prod.harga,
                              harga_jual: prod.harga_jual,
                              stok: prod.stok,
                              batches: state.pharmacyBatches[prod.uid] || prod.batches || [],
                          }
                        : undefined,
                };
            }),
            created_at: new Date().toISOString(),
        };
        state.pharmacyTemplates.unshift(created);
        sendJson(res, 201, { status: "success", message: "Template tersimpan", data: created });
        return true;
    }

    const tmplDetailMatch = pathname.match(/^\/api\/v1\/pharmacy\/prescriptions\/([^/]+)$/);
    if (tmplDetailMatch) {
        const uid = decodeURIComponent(tmplDetailMatch[1]);
        if (req.method === "GET") {
            const found = state.pharmacyTemplates.find((t) => t.uid === uid);
            if (!found) {
                sendJson(res, 404, { status: "error", message: "Template tidak ditemukan" });
                return true;
            }
            sendJson(res, 200, { status: "success", message: "", data: found });
            return true;
        }
        if (req.method === "DELETE") {
            const idx = state.pharmacyTemplates.findIndex((t) => t.uid === uid);
            if (idx === -1) {
                sendJson(res, 404, { status: "error", message: "Template tidak ditemukan" });
                return true;
            }
            state.pharmacyTemplates.splice(idx, 1);
            sendJson(res, 200, { status: "success", message: "Template dihapus" });
            return true;
        }
    }

    return false;
}
