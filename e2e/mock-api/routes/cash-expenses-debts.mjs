import { paginate, readBody, sendJson } from "../helpers.mjs";
import { getAuthUser, state } from "../state.mjs";

function nextId(prefix) {
    state.wave5Counter += 1;
    return `${prefix}-${state.wave5Counter}`;
}

function findCashAccount(uid) {
    return state.cashAccounts.find((a) => a.uid === uid) || null;
}

function findExpenseCategory(uid) {
    return state.expenseCategories.find((c) => c.uid === uid) || null;
}

function findAnyMember(uid) {
    return (
        state.debtMembers.find((m) => m.uid === uid) ||
        state.members.find((m) => m.uid === uid) ||
        null
    );
}

function recomputeSupplierReceivingDebt(rec) {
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

export async function handleCashExpensesDebtsRoutes(req, res, pathname, reqUrl) {
    const user = getAuthUser(req);

    // ─── Cash Accounts ──────────────────────────────────────────────────────
    if (pathname === "/api/v1/cash-accounts/transfer" && req.method === "POST") {
        const body = await readBody(req);
        const fromUid = body.from_account_uid;
        const toUid = body.to_account_uid;
        const amount = Number(body.amount || 0);
        if (!fromUid || !toUid || fromUid === toUid) {
            sendJson(res, 422, { status: "error", message: "Akun asal dan tujuan harus berbeda." });
            return true;
        }
        const fromAcc = findCashAccount(fromUid);
        const toAcc = findCashAccount(toUid);
        if (!fromAcc || !toAcc) {
            sendJson(res, 404, { status: "error", message: "Akun kas tidak ditemukan." });
            return true;
        }
        if (amount <= 0 || amount > Number(fromAcc.saldo || 0)) {
            sendJson(res, 422, { status: "error", message: "Saldo akun asal tidak mencukupi." });
            return true;
        }
        fromAcc.saldo = Number(fromAcc.saldo) - amount;
        toAcc.saldo = Number(toAcc.saldo) + amount;
        const now = new Date().toISOString();
        state.cashFlow.unshift({
            uid: nextId("cf"),
            cash_account_uid: fromAcc.uid,
            cash_account: structuredClone(fromAcc),
            amount,
            tipe: "transfer",
            kategori: "Transfer Keluar",
            catatan: body.catatan || `Transfer ke ${toAcc.nama}`,
            created_at: now,
            user: { uid: user.uid, name: user.name },
        });
        sendJson(res, 200, {
            status: "success",
            message: "Transfer saldo berhasil.",
            data: { from_account: fromAcc, to_account: toAcc },
        });
        return true;
    }

    if (pathname === "/api/v1/cash-accounts" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: state.cashAccounts });
        return true;
    }

    if (pathname === "/api/v1/cash-accounts" && req.method === "POST") {
        const body = await readBody(req);
        const acc = {
            uid: nextId("cash"),
            nama: String(body.nama || "").trim() || "Akun Kas Baru",
            tipe: body.tipe || "cash",
            nomor_rekening: body.nomor_rekening || null,
            deskripsi: body.deskripsi || null,
            saldo: Number(body.saldo_awal || 0),
            is_active: true,
            created_at: new Date().toISOString(),
        };
        state.cashAccounts.push(acc);
        sendJson(res, 201, { status: "success", message: "Akun kas berhasil ditambahkan.", data: acc });
        return true;
    }

    const cashMutMatch = pathname.match(/^\/api\/v1\/cash-accounts\/([^/]+)\/(debit|credit)$/);
    if (cashMutMatch && req.method === "POST") {
        const acc = findCashAccount(cashMutMatch[1]);
        if (!acc) return sendJson(res, 404, { status: "error", message: "Akun kas tidak ditemukan." }), true;
        const tipe = cashMutMatch[2];
        const body = await readBody(req);
        const amount = Number(body.amount || 0);
        if (tipe === "credit" && amount > Number(acc.saldo || 0)) {
            sendJson(res, 422, { status: "error", message: "Saldo akun tidak mencukupi." });
            return true;
        }
        acc.saldo = tipe === "debit" ? Number(acc.saldo) + amount : Number(acc.saldo) - amount;
        state.cashFlow.unshift({
            uid: nextId("cf"),
            cash_account_uid: acc.uid,
            cash_account: structuredClone(acc),
            amount,
            tipe,
            kategori: body.kategori || (tipe === "debit" ? "Kas Masuk Manual" : "Kas Keluar Manual"),
            catatan: body.catatan || null,
            created_at: new Date().toISOString(),
            user: { uid: user.uid, name: user.name },
        });
        sendJson(res, 200, { status: "success", message: "Mutasi kas berhasil dicatat.", data: acc });
        return true;
    }

    const cashAccFlowMatch = pathname.match(/^\/api\/v1\/cash-accounts\/([^/]+)\/cashflow$/);
    if (cashAccFlowMatch && req.method === "GET") {
        const filtered = state.cashFlow.filter((f) => f.cash_account_uid === cashAccFlowMatch[1]);
        sendJson(res, 200, { status: "success", ...paginate(filtered, reqUrl.searchParams) });
        return true;
    }

    const cashAccDetailMatch = pathname.match(/^\/api\/v1\/cash-accounts\/([^/]+)$/);
    if (cashAccDetailMatch) {
        const idx = state.cashAccounts.findIndex((a) => a.uid === cashAccDetailMatch[1]);
        if (idx === -1) return sendJson(res, 404, { status: "error", message: "Akun kas tidak ditemukan." }), true;
        if (req.method === "GET") {
            return sendJson(res, 200, { status: "success", data: state.cashAccounts[idx] }), true;
        }
        if (req.method === "PUT") {
            const body = await readBody(req);
            state.cashAccounts[idx] = { ...state.cashAccounts[idx], ...body };
            return sendJson(res, 200, { status: "success", message: "Akun kas berhasil diperbarui.", data: state.cashAccounts[idx] }), true;
        }
        if (req.method === "DELETE") {
            state.cashAccounts.splice(idx, 1);
            return sendJson(res, 200, { status: "success", message: "Akun kas berhasil dihapus." }), true;
        }
    }

    if (pathname === "/api/v1/cash-flow" && req.method === "GET") {
        const accUid = reqUrl.searchParams.get("cash_account_uid");
        const tipe = reqUrl.searchParams.get("tipe");
        const filtered = state.cashFlow.filter((f) => {
            if (accUid && accUid !== "all" && f.cash_account_uid !== accUid) return false;
            if (tipe && tipe !== "all" && f.tipe !== tipe) return false;
            return true;
        });
        sendJson(res, 200, { status: "success", ...paginate(filtered, reqUrl.searchParams) });
        return true;
    }

    // ─── Expense Categories ─────────────────────────────────────────────────
    if (pathname === "/api/v1/expense-categories" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: state.expenseCategories });
        return true;
    }

    if (pathname === "/api/v1/expense-categories" && req.method === "POST") {
        const body = await readBody(req);
        const cat = {
            uid: nextId("ecat"),
            nama: String(body.nama || "").trim(),
            keterangan: body.keterangan || null,
            is_recurring: Boolean(body.is_recurring),
            hari_jatuh_tempo: body.is_recurring ? Number(body.hari_jatuh_tempo || 1) : null,
            chart_of_account_uid: body.chart_of_account_uid || null,
        };
        state.expenseCategories.push(cat);
        sendJson(res, 201, { status: "success", message: "Kategori pengeluaran berhasil ditambahkan.", data: cat });
        return true;
    }

    const expCatDetailMatch = pathname.match(/^\/api\/v1\/expense-categories\/([^/]+)$/);
    if (expCatDetailMatch) {
        const idx = state.expenseCategories.findIndex((c) => c.uid === expCatDetailMatch[1]);
        if (idx === -1) return sendJson(res, 404, { status: "error", message: "Kategori tidak ditemukan." }), true;
        if (req.method === "PUT") {
            const body = await readBody(req);
            state.expenseCategories[idx] = { ...state.expenseCategories[idx], ...body };
            return sendJson(res, 200, { status: "success", message: "Kategori berhasil diperbarui.", data: state.expenseCategories[idx] }), true;
        }
        if (req.method === "DELETE") {
            state.expenseCategories.splice(idx, 1);
            return sendJson(res, 200, { status: "success", message: "Kategori berhasil dihapus." }), true;
        }
    }

    // ─── Expenses ───────────────────────────────────────────────────────────
    if (pathname === "/api/v1/expenses/upcoming-dues" && req.method === "GET") {
        const now = new Date();
        const recurring = state.expenseCategories
            .filter((c) => c.is_recurring)
            .map((c) => {
                const day = Math.min(28, Math.max(1, Number(c.hari_jatuh_tempo || 28)));
                const dueDate = new Date(now.getFullYear(), now.getMonth(), day);
                const diffDays = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                return {
                    expense_category_uid: c.uid,
                    category_name: c.nama,
                    hari_jatuh_tempo: day,
                    tanggal_jatuh_tempo: dueDate.toISOString(),
                    status: diffDays < 0 ? "overdue" : "upcoming",
                    days_left: diffDays,
                };
            });
        sendJson(res, 200, { status: "success", data: recurring });
        return true;
    }

    if (pathname === "/api/v1/expenses" && req.method === "GET") {
        const search = (reqUrl.searchParams.get("search") || "").toLowerCase();
        const catUid = reqUrl.searchParams.get("expense_category_uid");
        const accUid = reqUrl.searchParams.get("cash_account_uid");
        const filtered = state.expenses.filter((e) => {
            if (search && !(e.nama || "").toLowerCase().includes(search) && !(e.catatan || "").toLowerCase().includes(search)) return false;
            if (catUid && catUid !== "all" && e.expense_category_uid !== catUid) return false;
            if (accUid && accUid !== "all" && e.cash_account_uid !== accUid) return false;
            return true;
        });
        sendJson(res, 200, { status: "success", ...paginate(filtered, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/expenses" && req.method === "POST") {
        const body = await readBody(req);
        const cat = findExpenseCategory(body.expense_category_uid);
        const acc = findCashAccount(body.cash_account_uid);
        const amount = Number(body.amount || 0);
        if (acc) {
            acc.saldo = Math.max(0, Number(acc.saldo || 0) - amount);
        }
        const exp = {
            uid: nextId("exp"),
            nomor_pengeluaran: `EXP-202612-${String(state.wave5Counter).padStart(3, "0")}`,
            expense_category_uid: body.expense_category_uid,
            cash_account_uid: body.cash_account_uid,
            nama: String(body.nama || "").trim() || (cat ? `Pembayaran ${cat.nama}` : "Pengeluaran"),
            amount,
            catatan: body.catatan || null,
            tanggal: body.tanggal || new Date().toISOString().slice(0, 10),
            status: "active",
            created_at: new Date().toISOString(),
            category: cat ? structuredClone(cat) : null,
            cash_account: acc ? structuredClone(acc) : null,
            user: { uid: user.uid, name: user.name },
        };
        state.expenses.unshift(exp);
        sendJson(res, 201, { status: "success", message: "Pengeluaran berhasil dicatat.", data: exp });
        return true;
    }

    const expDetailMatch = pathname.match(/^\/api\/v1\/expenses\/([^/]+)$/);
    if (expDetailMatch) {
        const idx = state.expenses.findIndex((e) => e.uid === expDetailMatch[1]);
        if (idx === -1) return sendJson(res, 404, { status: "error", message: "Pengeluaran tidak ditemukan." }), true;
        if (req.method === "PUT") {
            const body = await readBody(req);
            state.expenses[idx] = {
                ...state.expenses[idx],
                ...body,
                amount: Number(body.amount ?? state.expenses[idx].amount),
                category: findExpenseCategory(body.expense_category_uid || state.expenses[idx].expense_category_uid),
                cash_account: findCashAccount(body.cash_account_uid || state.expenses[idx].cash_account_uid),
            };
            return sendJson(res, 200, { status: "success", message: "Pengeluaran berhasil diperbarui.", data: state.expenses[idx] }), true;
        }
        if (req.method === "DELETE") {
            state.expenses.splice(idx, 1);
            return sendJson(res, 200, { status: "success", message: "Pengeluaran berhasil dihapus." }), true;
        }
    }

    // ─── Member Debts & Payments ────────────────────────────────────────────
    if (pathname === "/api/v1/members/debts" && req.method === "GET") {
        const search = (reqUrl.searchParams.get("search") || "").toLowerCase();
        const combined = [...state.debtMembers, ...state.members].filter((m) => Number(m.hutang || 0) > 0);
        const filtered = combined.filter((m) => {
            if (search && !m.nama.toLowerCase().includes(search) && !(m.kode || "").toLowerCase().includes(search)) return false;
            return true;
        });
        const totalHutang = filtered.reduce((s, m) => s + Number(m.hutang || 0), 0);
        sendJson(res, 200, {
            success: true,
            message: "OK",
            ...paginate(filtered, reqUrl.searchParams),
            summary: {
                total_members_with_debt: filtered.length,
                total_hutang: totalHutang,
            },
        });
        return true;
    }

    if (pathname === "/api/v1/members/payments" && req.method === "GET") {
        const search = (reqUrl.searchParams.get("search") || "").toLowerCase();
        const filtered = state.memberPayments.filter((p) => {
            if (!search) return true;
            return (
                (p.nomor_pembayaran || "").toLowerCase().includes(search) ||
                (p.member?.nama || "").toLowerCase().includes(search)
            );
        });
        sendJson(res, 200, { status: "success", ...paginate(filtered, reqUrl.searchParams) });
        return true;
    }

    const debtHistMatch = pathname.match(/^\/api\/v1\/members\/debt-history\/([^/]+)$/);
    if (debtHistMatch && req.method === "GET") {
        const member = findAnyMember(debtHistMatch[1]);
        if (!member) return sendJson(res, 404, { status: "error", message: "Member tidak ditemukan." }), true;
        const payments = state.memberPayments.filter((p) => p.member_uid === member.uid);
        sendJson(res, 200, {
            status: "success",
            data: {
                member,
                debt_transactions: { data: [], meta: { current_page: 1, last_page: 1, total: 0 } },
                payments: { data: payments, meta: { current_page: 1, last_page: 1, total: payments.length } },
            },
        });
        return true;
    }

    const payDebtMatch = pathname.match(/^\/api\/v1\/members\/pay-debt\/([^/]+)$/);
    if (payDebtMatch && req.method === "PATCH") {
        const member = findAnyMember(payDebtMatch[1]);
        if (!member) return sendJson(res, 404, { status: "error", message: "Member tidak ditemukan." }), true;
        const body = await readBody(req);
        const amount = Number(body.amount || 0);
        const before = Number(member.hutang || 0);
        const after = Math.max(0, before - amount);
        member.hutang = after;
        const payment = {
            uid: nextId("mpay"),
            member_uid: member.uid,
            nomor_pembayaran: `MPAY-${String(state.wave5Counter).padStart(3, "0")}`,
            jumlah_bayar: amount,
            metode_pembayaran: body.metode_pembayaran || "cash",
            cash_received: body.cash_received ?? amount,
            kembalian: Math.max(0, Number(body.cash_received ?? amount) - amount),
            jenis_kartu: body.jenis_kartu || null,
            nomor_kartu_akhir: body.nomor_kartu_akhir || null,
            referensi_edc: body.referensi_edc || null,
            hutang_sebelum: before,
            hutang_sesudah: after,
            tanggal_bayar: body.tanggal_bayar || new Date().toISOString().slice(0, 10),
            catatan: body.catatan || null,
            catatan_void: null,
            status: "completed",
            created_at: new Date().toISOString(),
            user: { uid: user.uid, name: user.name },
            cash_account: { uid: "cash-main", nama: "Kas Utama", tipe: "cash" },
            member: structuredClone(member),
        };
        state.memberPayments.unshift(payment);
        sendJson(res, 200, { status: "success", message: "Pembayaran hutang member berhasil.", data: { member, payment } });
        return true;
    }

    const voidMemberPayMatch = pathname.match(/^\/api\/v1\/members\/([^/]+)\/debt\/([^/]+)\/void$/);
    if (voidMemberPayMatch && req.method === "POST") {
        const [, memberUid, paymentUid] = voidMemberPayMatch;
        const payment = state.memberPayments.find((p) => p.uid === paymentUid);
        if (!payment) return sendJson(res, 404, { status: "error", message: "Pembayaran tidak ditemukan." }), true;
        const body = await readBody(req);
        payment.status = "void";
        payment.catatan_void = String(body.alasan || "").trim();
        const member = findAnyMember(memberUid);
        if (member) {
            member.hutang = Number(member.hutang || 0) + Number(payment.jumlah_bayar || 0);
            payment.member = structuredClone(member);
        }
        sendJson(res, 200, { status: "success", message: "Pembayaran berhasil dibatalkan (void)." });
        return true;
    }

    // ─── Supplier Bulk Payment (used by Wave 5 Supplier Debts Detail) ───────
    if (pathname === "/api/v1/purchase/payment/bulk" && req.method === "POST") {
        const body = await readBody(req);
        const uids = Array.isArray(body.receiving_uids) ? body.receiving_uids : [];
        const created = [];
        for (const recUid of uids) {
            const rec = state.receivings.find((r) => r.uid === recUid);
            if (!rec || rec.sisa_hutang <= 0) continue;
            const amt = Number(rec.sisa_hutang || 0);
            const acc = findCashAccount(body.cash_account_uid);
            if (acc) acc.saldo = Math.max(0, Number(acc.saldo || 0) - amt);
            const pay = {
                uid: nextId("pay"),
                nomor_transaksi: `PAY-202612-${String(state.wave5Counter).padStart(3, "0")}`,
                referensi_uid: rec.uid,
                stock_receiving: rec,
                cash_account_uid: body.cash_account_uid,
                metode_pembayaran: body.metode_pembayaran || "cash",
                total: amt,
                status: "completed",
                catatan: body.catatan || "Pelunasan Sekaligus",
                created_at: new Date().toISOString(),
            };
            state.purchasePayments.unshift(pay);
            recomputeSupplierReceivingDebt(rec);
            created.push(pay);
        }
        sendJson(res, 201, { status: "success", message: "Pelunasan hutang sekaligus berhasil disimpan.", data: created });
        return true;
    }

    return false;
}
