import { readBody, sendJson } from "../helpers.mjs";
import {
    CASH_ACCOUNTS,
    EXPENSE_CATEGORIES,
    STORE_HQ,
    buildCostMappingBoard,
    getAuthUser,
    state,
} from "../state.mjs";

function computeProductionRecord(uid, nomor, body, user) {
    const isCompleted = body.status === "completed";
    const qtyKotorTotal = (body.outputs || []).reduce(
        (sum, o) => sum + Number(o.kuantitas || 0) + Number(o.reject_kuantitas || 0),
        0,
    );

    let totalBahan = 0;
    const materials = (body.materials || []).map((m, idx) => {
        const prod = state.products.find((p) => p.uid === m.product_uid) || state.products[0];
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
        const prod = state.products.find((p) => p.uid === o.product_uid) || state.products[2];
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
        store_uid: STORE_HQ.uid,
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

export async function handleProductionPricingRoutes(req, res, pathname, reqUrl) {
    if (pathname.startsWith("/api/v1/products/barcode/")) {
        const query = decodeURIComponent(pathname.replace("/api/v1/products/barcode/", "")).toLowerCase();
        const isRawParam = reqUrl.searchParams.get("is_raw_material");
        const matched = state.products.filter((p) => {
            if (isRawParam === "1" && !p.is_raw_material) return false;
            if (isRawParam === "0" && p.is_raw_material) return false;
            return (
                p.nama.toLowerCase().includes(query) ||
                (p.barcode || "").toLowerCase().includes(query)
            );
        });
        sendJson(res, 200, { status: "success", data: matched });
        return true;
    }

    const productDetailMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)$/);
    if (productDetailMatch && req.method === "GET") {
        const found = state.products.find((p) => p.uid === productDetailMatch[1]);
        if (!found) {
            sendJson(res, 404, { message: "Not found" });
            return true;
        }
        sendJson(res, 200, { status: "success", data: found });
        return true;
    }

    if (pathname === "/api/v1/cash-accounts") {
        sendJson(res, 200, { status: "success", data: CASH_ACCOUNTS });
        return true;
    }

    if (pathname === "/api/v1/expense-categories") {
        sendJson(res, 200, { status: "success", data: EXPENSE_CATEGORIES });
        return true;
    }

    // ─── Price Recommendations & Cost Mappings ──────────────────────────────
    if (pathname === "/api/v1/price-recommendations/cost-mappings" && req.method === "GET") {
        const lookback = Number(reqUrl.searchParams.get("lookback_days") || 30);
        sendJson(res, 200, { status: "success", data: buildCostMappingBoard(lookback) });
        return true;
    }

    if (pathname === "/api/v1/price-recommendations/cost-mappings" && req.method === "PUT") {
        const user = getAuthUser(req);
        const canEditMapping =
            user.roles.includes("admin") ||
            user.permissions.includes("manage_production") ||
            user.permissions.includes("manage_expenses") ||
            user.permissions.includes("manage_products");
        if (!canEditMapping) {
            sendJson(res, 403, { message: "Forbidden" });
            return true;
        }
        const body = await readBody(req);
        for (const item of body.mappings || []) {
            state.pricingMappings[item.expense_category_uid] = item.cost_component ?? null;
        }
        sendJson(res, 200, {
            status: "success",
            message: "Pemetaan biaya berhasil diperbarui.",
            data: buildCostMappingBoard(Number(body.lookback_days || 30)),
        });
        return true;
    }

    if (pathname === "/api/v1/price-recommendations/summary" && req.method === "GET") {
        const lookback = Number(reqUrl.searchParams.get("lookback_days") || 30);
        const finishedProducts = state.products.filter((p) => !p.is_raw_material && !p.is_jasa);
        const allItems = finishedProducts.map((p) => state.pricingSnapshots[p.uid]);
        const board = buildCostMappingBoard(lookback);
        const directTotal = board.components.find((c) => c.key === "direct_batch_cost")?.amount_window ?? 0;
        const overheadTotal = board.components.find((c) => c.key === "monthly_overhead")?.amount_window ?? 0;
        const rawExtraTotal = board.components.find((c) => c.key === "raw_material_hpp")?.amount_window ?? 0;
        sendJson(res, 200, {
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
        return true;
    }

    if (pathname === "/api/v1/price-recommendations" && req.method === "GET") {
        const page = Math.max(1, Number(reqUrl.searchParams.get("page") || 1));
        const perPage = Math.min(100, Math.max(1, Number(reqUrl.searchParams.get("per_page") || 15)));
        const actionFilter = reqUrl.searchParams.get("action") || "all";
        const searchFilter = (reqUrl.searchParams.get("search") || reqUrl.searchParams.get("q") || "").toLowerCase();
        const finishedProducts = state.products.filter((p) => !p.is_raw_material && !p.is_jasa);
        const allItems = finishedProducts.map((p) => {
            const snap = state.pricingSnapshots[p.uid];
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
        sendJson(res, 200, {
            status: "success",
            data: pagedItems,
            meta: {
                current_page: page,
                last_page: lastPage,
                per_page: perPage,
                total,
            },
        });
        return true;
    }

    if (pathname === "/api/v1/price-recommendations/calculate-bulk" && req.method === "POST") {
        const body = await readBody(req);
        const allSnaps = Object.values(state.pricingSnapshots);
        const targetSnaps = body.only_stale ? [] : allSnaps;
        const limit = Math.min(500, Math.max(1, Number(body.limit || 500)));
        const offset = Math.max(0, Number(body.offset || 0));
        const slice = targetSnaps.slice(offset, offset + limit);
        const nextOffset = offset + slice.length < targetSnaps.length ? offset + slice.length : null;
        sendJson(res, 200, {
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
        return true;
    }

    const priceRecDetailMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)\/price-recommendation$/);
    if (priceRecDetailMatch && req.method === "GET") {
        const snap = state.pricingSnapshots[priceRecDetailMatch[1]];
        if (!snap) {
            sendJson(res, 404, { message: "Not found" });
            return true;
        }
        sendJson(res, 200, { status: "success", data: { recommendation: snap, cache_hit: true } });
        return true;
    }

    const priceRecCalcMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)\/price-recommendation\/calculate$/);
    if (priceRecCalcMatch && req.method === "POST") {
        const prodUid = priceRecCalcMatch[1];
        const snap = state.pricingSnapshots[prodUid];
        if (!snap) {
            sendJson(res, 404, { message: "Not found" });
            return true;
        }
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
        state.pricingSnapshots[prodUid] = updated;
        state.pricingHistory[prodUid] = [updated, ...(state.pricingHistory[prodUid] || [])];
        sendJson(res, 200, { status: "success", data: { recommendation: updated, cache_hit: false } });
        return true;
    }

    const priceRecApplyMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)\/price-recommendation\/apply$/);
    if (priceRecApplyMatch && req.method === "POST") {
        const user = getAuthUser(req);
        if (!user.roles.includes("admin") && !user.permissions.includes("manage_products")) {
            sendJson(res, 403, { message: "Forbidden - manage_products required" });
            return true;
        }
        const prodUid = priceRecApplyMatch[1];
        const snap = state.pricingSnapshots[prodUid];
        const prod = state.products.find((p) => p.uid === prodUid);
        if (!snap || !prod) {
            sendJson(res, 404, { message: "Not found" });
            return true;
        }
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
        state.pricingSnapshots[prodUid] = updated;
        state.pricingHistory[prodUid] = (state.pricingHistory[prodUid] || []).map((h, i) => (i === 0 ? updated : h));
        state.productPriceLogs[prodUid] = [
            {
                uid: `plog-${Date.now()}`,
                product_uid: prodUid,
                store_uid: STORE_HQ.uid,
                store: { uid: STORE_HQ.uid, nama: STORE_HQ.nama },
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
            ...(state.productPriceLogs[prodUid] || []),
        ];
        sendJson(res, 200, {
            status: "success",
            message: "Harga jual berhasil diterapkan.",
            data: { recommendation: updated, product_uid: prodUid, store_uid: STORE_HQ.uid, applied_selling_price: finalPrice },
        });
        return true;
    }

    const priceRecHistMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)\/price-recommendations\/history$/);
    if (priceRecHistMatch && req.method === "GET") {
        const list = state.pricingHistory[priceRecHistMatch[1]] || [];
        sendJson(res, 200, {
            status: "success",
            data: list,
            meta: { current_page: 1, last_page: 1, per_page: 10, total: list.length },
        });
        return true;
    }

    const priceLogsMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)\/price-logs$/);
    if (priceLogsMatch && req.method === "GET") {
        const list = state.productPriceLogs[priceLogsMatch[1]] || [];
        sendJson(res, 200, {
            status: "success",
            data: list,
            meta: { current_page: 1, last_page: 1, per_page: 10, total: list.length },
        });
        return true;
    }

    if (pathname === "/api/v1/inventory/suppliers/all") {
        sendJson(res, 200, { status: "success", data: [{ uid: "sup-1", nama: "Supplier Kain Bandung" }] });
        return true;
    }
    if (pathname === "/api/v1/purchase/order/outstanding") {
        sendJson(res, 200, { status: "success", data: [] });
        return true;
    }

    if (pathname === "/api/v1/productions" && req.method === "GET") {
        sendJson(res, 200, {
            status: "success",
            data: state.productions,
            meta: { current_page: 1, last_page: 1, per_page: 15, total: state.productions.length },
        });
        return true;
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
            sendJson(res, 403, { message: "Forbidden - expense permission required" });
            return true;
        }

        const uid = `prd-uid-${state.prodCounter}`;
        const nomor = `PRD-20261217-00${state.prodCounter}`;
        state.prodCounter++;
        const record = computeProductionRecord(uid, nomor, body, user);
        state.productions.unshift(record);
        sendJson(res, 201, { status: "success", message: "Produksi disimpan.", data: record });
        return true;
    }

    const detailMatch = pathname.match(/^\/api\/v1\/productions\/([^/]+)$/);
    if (detailMatch && req.method === "GET") {
        const found = state.productions.find((p) => p.uid === detailMatch[1]);
        if (!found) {
            sendJson(res, 404, { message: "Not found" });
            return true;
        }
        sendJson(res, 200, { status: "success", data: found });
        return true;
    }

    if (detailMatch && req.method === "PUT") {
        const user = getAuthUser(req);
        const idx = state.productions.findIndex((p) => p.uid === detailMatch[1]);
        if (idx === -1) {
            sendJson(res, 404, { message: "Not found" });
            return true;
        }
        const body = await readBody(req);
        const existing = state.productions[idx];
        const updated = computeProductionRecord(existing.uid, existing.nomor_produksi, body, user);
        state.productions[idx] = updated;
        sendJson(res, 200, { status: "success", message: "Produksi diperbarui.", data: updated });
        return true;
    }

    if (detailMatch && req.method === "DELETE") {
        const idx = state.productions.findIndex((p) => p.uid === detailMatch[1]);
        if (idx === -1) {
            sendJson(res, 404, { message: "Not found" });
            return true;
        }
        state.productions.splice(idx, 1);
        sendJson(res, 200, { status: "success", message: "Draft dihapus." });
        return true;
    }

    const finalizeMatch = pathname.match(/^\/api\/v1\/productions\/([^/]+)\/finalize$/);
    if (finalizeMatch && req.method === "POST") {
        const found = state.productions.find((p) => p.uid === finalizeMatch[1]);
        if (!found) {
            sendJson(res, 404, { message: "Not found" });
            return true;
        }
        const body = await readBody(req);
        found.status = "completed";
        if (body.tanggal_selesai) found.tanggal_selesai = body.tanggal_selesai;
        if (body.cash_account_uid) found.cash_account_uid = body.cash_account_uid;
        sendJson(res, 200, { status: "success", message: "Produksi diselesaikan.", data: found });
        return true;
    }

    const voidMatch = pathname.match(/^\/api\/v1\/productions\/([^/]+)\/void$/);
    if (voidMatch && req.method === "POST") {
        const found = state.productions.find((p) => p.uid === voidMatch[1]);
        if (!found) {
            sendJson(res, 404, { message: "Not found" });
            return true;
        }
        found.status = "void";
        found.voided_at = new Date().toISOString();
        found.additional_costs = (found.additional_costs || []).map((c) => ({
            ...c,
            expense: c.expense ? { ...c.expense, status: "void" } : null,
        }));
        sendJson(res, 200, { status: "success", data: found });
        return true;
    }

    return false;
}
