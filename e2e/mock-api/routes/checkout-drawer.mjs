import { paginate, readBody, sendJson } from "../helpers.mjs";
import { getAuthUser, state } from "../state.mjs";

function computeWholesaleSubtotal(prod, qty, overridePrice) {
    const unitPrice = overridePrice !== undefined && prod.is_jasa ? Number(overridePrice) : Number(prod.harga_jual ?? prod.harga ?? 0);
    if (
        prod.is_grosir &&
        prod.harga_grosir > 0 &&
        prod.min_qty_grosir > 0 &&
        qty >= prod.min_qty_grosir
    ) {
        const packages = Math.floor(qty / prod.min_qty_grosir);
        const wholesaleQty = packages * prod.min_qty_grosir;
        const normalQty = qty - wholesaleQty;
        const subtotal = wholesaleQty * prod.harga_grosir + normalQty * unitPrice;
        const savings = Math.max(0, qty * unitPrice - subtotal);
        return { unitPrice, subtotal, savings };
    }
    return { unitPrice, subtotal: qty * unitPrice, savings: 0 };
}

function getActiveSessionForUser(user) {
    if (state.activeDrawerSessionUid) {
        const found = state.cashDrawerSessions.find(
            (s) => s.uid === state.activeDrawerSessionUid && s.status === "open"
        );
        if (found) return found;
    }
    return state.cashDrawerSessions.find(
        (s) => s.status === "open" && s.user_uid === user.uid
    ) || null;
}

export async function handleCheckoutDrawerRoutes(req, res, pathname, reqUrl) {
    const user = getAuthUser(req);

    // ─── Cash Drawer ────────────────────────────────────────────────────────
    if (pathname === "/api/v1/cash-drawer/current" && req.method === "GET") {
        const active = getActiveSessionForUser(user);
        sendJson(res, 200, { status: "success", data: active });
        return true;
    }

    if (pathname === "/api/v1/cash-drawer/open" && req.method === "POST") {
        const body = await readBody(req);
        const opening = Number(body.opening_balance ?? 0);
        const now = new Date().toISOString();
        const uid = `shift-${state.drawerCounter++}`;
        const session = {
            uid,
            user_uid: user.uid,
            user: { uid: user.uid, name: user.name, username: user.username },
            opening_balance: opening,
            opening_note: body.opening_note || null,
            expected_cash: opening,
            cash_sales_total: 0,
            cash_in_total: 0,
            cash_out_total: 0,
            cash_refunds_total: 0,
            actual_closing_balance: null,
            difference: null,
            closing_note: null,
            status: "open",
            opened_at: now,
            closed_at: null,
            movements: [
                {
                    uid: `mov-open-${uid}`,
                    cash_drawer_session_uid: uid,
                    user_uid: user.uid,
                    type: "opening",
                    amount: opening,
                    balance_before: 0,
                    balance_after: opening,
                    note: body.opening_note || "Saldo awal shift",
                    created_at: now,
                    updated_at: now,
                },
            ],
            transactions: [],
        };
        state.cashDrawerSessions.unshift(session);
        state.activeDrawerSessionUid = uid;
        sendJson(res, 201, { status: "success", message: "Shift kasir berhasil dibuka.", data: session });
        return true;
    }

    if (pathname === "/api/v1/cash-drawer/sessions" && req.method === "GET") {
        const statusFilter = reqUrl.searchParams.get("status");
        const userFilter = reqUrl.searchParams.get("user_uid");
        const filtered = state.cashDrawerSessions.filter((s) => {
            if (statusFilter && s.status !== statusFilter) return false;
            if (userFilter && s.user_uid !== userFilter) return false;
            return true;
        });
        const paged = paginate(filtered, reqUrl.searchParams);
        sendJson(res, 200, { status: "success", ...paged });
        return true;
    }

    const drawerDetailMatch = pathname.match(/^\/api\/v1\/cash-drawer\/sessions\/([^/]+)$/);
    if (drawerDetailMatch && req.method === "GET") {
        const found = state.cashDrawerSessions.find((s) => s.uid === drawerDetailMatch[1]);
        if (!found) {
            sendJson(res, 404, { status: "error", message: "Sesi kasir tidak ditemukan." });
            return true;
        }
        sendJson(res, 200, { status: "success", data: found });
        return true;
    }

    const cashInMatch = pathname.match(/^\/api\/v1\/cash-drawer\/sessions\/([^/]+)\/cash-in$/);
    if (cashInMatch && req.method === "POST") {
        const found = state.cashDrawerSessions.find((s) => s.uid === cashInMatch[1]);
        if (!found) {
            sendJson(res, 404, { status: "error", message: "Sesi kasir tidak ditemukan." });
            return true;
        }
        const body = await readBody(req);
        const amount = Number(body.amount || 0);
        const now = new Date().toISOString();
        const before = found.expected_cash;
        found.expected_cash += amount;
        found.cash_in_total += amount;
        const mov = {
            uid: `mov-in-${Date.now()}`,
            cash_drawer_session_uid: found.uid,
            user_uid: user.uid,
            type: "cash_in",
            amount,
            balance_before: before,
            balance_after: found.expected_cash,
            note: body.note || "Uang masuk",
            created_at: now,
            updated_at: now,
        };
        found.movements.unshift(mov);
        sendJson(res, 200, { status: "success", message: "Cash in tercatat.", data: mov });
        return true;
    }

    const cashOutMatch = pathname.match(/^\/api\/v1\/cash-drawer\/sessions\/([^/]+)\/cash-out$/);
    if (cashOutMatch && req.method === "POST") {
        const found = state.cashDrawerSessions.find((s) => s.uid === cashOutMatch[1]);
        if (!found) {
            sendJson(res, 404, { status: "error", message: "Sesi kasir tidak ditemukan." });
            return true;
        }
        const body = await readBody(req);
        const amount = Number(body.amount || 0);
        const now = new Date().toISOString();
        const before = found.expected_cash;
        found.expected_cash -= amount;
        found.cash_out_total += amount;
        const mov = {
            uid: `mov-out-${Date.now()}`,
            cash_drawer_session_uid: found.uid,
            user_uid: user.uid,
            type: "cash_out",
            amount,
            balance_before: before,
            balance_after: found.expected_cash,
            note: body.note || "Uang keluar",
            created_at: now,
            updated_at: now,
        };
        found.movements.unshift(mov);
        sendJson(res, 200, { status: "success", message: "Cash out tercatat.", data: mov });
        return true;
    }

    const closeMatch = pathname.match(/^\/api\/v1\/cash-drawer\/sessions\/([^/]+)\/close$/);
    if (closeMatch && req.method === "POST") {
        const found = state.cashDrawerSessions.find((s) => s.uid === closeMatch[1]);
        if (!found) {
            sendJson(res, 404, { status: "error", message: "Sesi kasir tidak ditemukan." });
            return true;
        }
        const body = await readBody(req);
        const actual = Number(body.actual_closing_balance ?? found.expected_cash);
        const now = new Date().toISOString();
        found.status = "closed";
        found.actual_closing_balance = actual;
        found.difference = actual - found.expected_cash;
        found.closing_note = body.closing_note || null;
        found.closed_at = now;
        if (state.activeDrawerSessionUid === found.uid) {
            state.activeDrawerSessionUid = null;
        }
        sendJson(res, 200, { status: "success", message: "Sesi shift berhasil ditutup.", data: found });
        return true;
    }

    // ─── Product Sync & Members ─────────────────────────────────────────────
    if (pathname === "/api/v1/products/sync" && req.method === "GET") {
        sendJson(res, 200, {
            status: "success",
            data: {
                items: state.products,
                next_after_ts: null,
                next_after_uid: null,
                has_more: false,
            },
        });
        return true;
    }

    if (pathname === "/api/v1/members" && req.method === "GET") {
        const search = (reqUrl.searchParams.get("search") || "").toLowerCase();
        const filtered = state.members.filter((m) => {
            if (!search) return true;
            return (
                m.nama.toLowerCase().includes(search) ||
                (m.kode || "").toLowerCase().includes(search)
            );
        });
        const paged = paginate(filtered, reqUrl.searchParams);
        sendJson(res, 200, { status: "success", ...paged });
        return true;
    }

    if (pathname === "/api/v1/members" && req.method === "POST") {
        const body = await readBody(req);
        const member = {
            uid: `mem-${Date.now()}`,
            kode: body.kode || `MBR-${String(state.members.length + 1).padStart(3, "0")}`,
            nama: body.nama || "Member Baru",
            telepon: body.telepon || "",
            email: body.email || "",
            poin: 0,
            hutang: 0,
            status: "active",
        };
        state.members.push(member);
        sendJson(res, 201, { status: "success", data: member });
        return true;
    }

    const memberPointsMatch = pathname.match(/^\/api\/v1\/members\/([^/]+)\/points$/);
    if (memberPointsMatch && req.method === "PATCH") {
        const member = state.members.find((m) => m.uid === memberPointsMatch[1]);
        if (!member) {
            sendJson(res, 404, { status: "error", message: "Member tidak ditemukan." });
            return true;
        }
        const body = await readBody(req);
        const pts = Number(body.points || 0);
        member.poin = body.type === "subtract" ? Math.max(0, member.poin - pts) : member.poin + pts;
        sendJson(res, 200, { status: "success", data: member });
        return true;
    }

    const memberPayDebtMatch = pathname.match(/^\/api\/v1\/members\/pay-debt\/([^/]+)$/);
    if (memberPayDebtMatch && req.method === "PATCH") {
        const member = state.members.find((m) => m.uid === memberPayDebtMatch[1]);
        if (!member) {
            sendJson(res, 404, { status: "error", message: "Member tidak ditemukan." });
            return true;
        }
        const body = await readBody(req);
        const amount = Number(body.amount || body.nominal_bayar || 0);
        member.hutang = Math.max(0, member.hutang - amount);
        sendJson(res, 200, {
            status: "success",
            data: {
                member,
                payment: { uid: body.uid || `mp-${Date.now()}`, amount, member_uid: member.uid },
            },
        });
        return true;
    }

    // ─── Transactions ───────────────────────────────────────────────────────
    if (pathname === "/api/v1/transactions" && req.method === "GET") {
        const search = (reqUrl.searchParams.get("search") || "").toLowerCase();
        const statusFilter = reqUrl.searchParams.get("status");
        const methodFilter = reqUrl.searchParams.get("payment_method");
        const filtered = state.transactions.filter((t) => {
            if (statusFilter && statusFilter !== "all" && t.status !== statusFilter) return false;
            if (methodFilter && methodFilter !== "all" && t.metode_pembayaran !== methodFilter) return false;
            if (
                search &&
                !(t.nomor_transaksi || "").toLowerCase().includes(search) &&
                !(t.nama_transaksi || "").toLowerCase().includes(search)
            ) {
                return false;
            }
            return true;
        });
        const paged = paginate(filtered, reqUrl.searchParams);
        sendJson(res, 200, { status: "success", ...paged });
        return true;
    }

    if (pathname === "/api/v1/transactions" && req.method === "POST") {
        const body = await readBody(req);
        const existing = body.uid ? state.transactions.find((t) => t.uid === body.uid) : null;
        if (existing) {
            sendJson(res, 200, { status: "success", data: existing });
            return true;
        }

        let subtotal = 0;
        let wholesaleSavings = 0;
        const items = (body.items || []).map((raw, idx) => {
            const pUid = raw.product_uid || raw.product_id;
            const prod = state.products.find((p) => p.uid === pUid);
            const qty = Number(raw.quantity || raw.kuantitas || 0);
            if (!prod) {
                return {
                    uid: `ti-${Date.now()}-${idx}`,
                    product_uid: pUid,
                    nama_produk: pUid,
                    kuantitas: qty,
                    harga_satuan: Number(raw.harga_satuan || 0),
                    subtotal: qty * Number(raw.harga_satuan || 0),
                };
            }
            const calc = computeWholesaleSubtotal(prod, qty, raw.harga_satuan);
            subtotal += calc.subtotal;
            wholesaleSavings += calc.savings;
            if (!prod.is_jasa) {
                prod.stok = Math.max(0, Number((prod.stok - qty).toFixed(4)));
            }
            return {
                uid: `ti-${Date.now()}-${idx}`,
                product_uid: prod.uid,
                nama_produk: prod.nama,
                kuantitas: qty,
                harga_satuan: calc.unitPrice,
                harga_grosir: prod.harga_grosir ?? null,
                min_qty_grosir: prod.min_qty_grosir ?? null,
                diskon_item: calc.savings,
                subtotal: calc.subtotal,
            };
        });

        const compoundedItems = Array.isArray(body.compounded_items) ? body.compounded_items : [];
        const compoundedSubtotal = compoundedItems.reduce(
            (acc, comp) => acc + Number(comp.total_harga || 0),
            0
        );
        subtotal += compoundedSubtotal;

        const discount = Number(body.discount ?? body.diskon ?? 0);
        const tax = Number(body.tax ?? body.pajak ?? 0);
        const total = Math.max(0, subtotal - discount + tax);
        const method = body.metode_pembayaran || body.payment_method || "cash";
        const cashReceived = Number(body.cash_received ?? body.nominal_bayar ?? 0);
        const cardAmount = Number(body.card_amount ?? (method === "card" ? total : 0));
        const debtAmount =
            method === "debt" ? Math.max(0, total - (cashReceived + cardAmount)) : 0;
        const kembalian = method === "cash" ? Math.max(0, cashReceived - total) : 0;
        const member = body.member_uid
            ? state.members.find((m) => m.uid === body.member_uid) || null
            : null;
        if (method === "debt" && member) {
            member.hutang += debtAmount;
        }

        const now = new Date().toISOString();
        const uid = body.uid || `trx-uid-${state.trxCounter}`;
        const nomor = `TRX-20261230-${String(state.trxCounter++).padStart(4, "0")}`;
        const record = {
            uid,
            nomor_transaksi: nomor,
            nama_transaksi: body.nama_transaksi || null,
            tanggal_transaksi: now,
            created_at: now,
            status: "completed",
            user: { uid: user.uid, name: user.name, nama: user.name },
            member,
            metode_pembayaran: method,
            subtotal,
            diskon: discount,
            diskon_grosir: wholesaleSavings,
            pajak: tax,
            total,
            nominal_bayar: method === "cash" ? cashReceived : method === "debt" ? cashReceived + cardAmount : total,
            cash_received: cashReceived,
            cash_amount: method === "cash" ? total : method === "debt" ? cashReceived : 0,
            card_amount: cardAmount,
            debt_amount: debtAmount,
            kembalian,
            jenis_kartu: body.jenis_kartu || body.card_type || null,
            nomor_kartu_akhir: body.nomor_kartu_akhir || body.last_four || null,
            is_remitted: false,
            remittance_status: null,
            items,
            ...(compoundedItems.length > 0 ? { compounded_items: compoundedItems } : {}),
        };
        state.transactions.unshift(record);

        if (compoundedItems.length > 0) {
            compoundedItems.forEach((comp, idx) => {
                state.pharmacyHistory.unshift({
                    uid: `hist-rx-${uid}-${idx + 1}`,
                    nama_racikan: comp.nama_racikan,
                    jenis_racikan: comp.jenis_racikan || "puyer",
                    jumlah_kemasan: Number(comp.jumlah_kemasan || 1),
                    aturan_pakai: comp.aturan_pakai || "",
                    tuslah_fee: Number(comp.tuslah_fee || 0),
                    embalase_fee: Number(comp.embalase_fee || 0),
                    total_harga: Number(comp.total_harga || 0),
                    created_at: now,
                    sale: {
                        uid: record.uid,
                        nomor_transaksi: record.nomor_transaksi,
                        created_at: now,
                        user: { name: user.name },
                    },
                    ingredients: comp.ingredients || [],
                });
            });
        }

        const activeDrawer = getActiveSessionForUser(user);
        if (activeDrawer) {
            const cashAdded = method === "cash" ? total : method === "debt" ? cashReceived : 0;
            if (cashAdded > 0) {
                activeDrawer.expected_cash += cashAdded;
                activeDrawer.cash_sales_total += cashAdded;
            }
            activeDrawer.transactions.unshift(record);
        }

        sendJson(res, 201, { status: "success", data: record });
        return true;
    }

    const trxDetailMatch = pathname.match(/^\/api\/v1\/transactions\/([^/]+)$/);
    if (trxDetailMatch && req.method === "GET") {
        const found = state.transactions.find((t) => t.uid === trxDetailMatch[1]);
        if (!found) {
            sendJson(res, 404, { status: "error", message: "Transaksi tidak ditemukan." });
            return true;
        }
        sendJson(res, 200, { status: "success", data: found });
        return true;
    }

    const trxVoidMatch = pathname.match(/^\/api\/v1\/transactions\/([^/]+)\/void$/);
    if (trxVoidMatch && req.method === "POST") {
        const found = state.transactions.find((t) => t.uid === trxVoidMatch[1]);
        if (!found) {
            sendJson(res, 404, { status: "error", message: "Transaksi tidak ditemukan." });
            return true;
        }
        if (found.is_remitted) {
            sendJson(res, 422, {
                status: "error",
                message: "Transaksi tidak dapat dibatalkan karena sudah masuk setoran konsinyasi.",
            });
            return true;
        }
        const body = await readBody(req);
        found.status = "void";
        found.void_reason = body.void_reason || "Dibatalkan";
        for (const item of found.items || []) {
            const prod = state.products.find((p) => p.uid === item.product_uid);
            if (prod && !prod.is_jasa) {
                prod.stok = Number((prod.stok + Number(item.kuantitas || 0)).toFixed(4));
            }
        }
        sendJson(res, 200, {
            status: "success",
            message: "Transaksi berhasil dibatalkan.",
            transaction: found,
        });
        return true;
    }

    return false;
}
