import { paginate, readBody, sendJson } from "../helpers.mjs";
import { getAuthUser, state } from "../state.mjs";

function nextId(prefix) {
    state.wave6Counter += 1;
    return `${prefix}-${state.wave6Counter}`;
}

function buildCoaTree() {
    const map = new Map();
    for (const acc of state.coaFlat) {
        map.set(acc.uid, { ...acc, children_recursive: [], children: [] });
    }
    const roots = [];
    for (const node of map.values()) {
        if (node.parent_uid && map.has(node.parent_uid)) {
            const parent = map.get(node.parent_uid);
            parent.children_recursive.push(node);
            parent.children.push(node);
        } else {
            roots.push(node);
        }
    }
    return roots;
}

function buildBalanceSheet(asOfDate) {
    return {
        as_of_date: asOfDate,
        assets: {
            total_assets: 15500000,
            items: [
                {
                    uid: "coa-1100",
                    kode: "1-1000",
                    nama: "Aset Lancar",
                    is_parent: true,
                    amount: 12500000,
                    debit: 12500000,
                    credit: 0,
                    children: [
                        { uid: "coa-1110", kode: "1-1100", nama: "Kas Utama", amount: 12500000, debit: 12500000, credit: 0 },
                    ],
                },
                { uid: "coa-1210", kode: "1-2100", nama: "Peralatan Toko", amount: 3000000, debit: 3000000, credit: 0 },
            ],
        },
        liabilities: {
            total_liabilities: 2000000,
            items: [
                { uid: "coa-2000", kode: "2-1100", nama: "Hutang Usaha", amount: 2000000, debit: 0, credit: 2000000 },
            ],
        },
        equity: {
            total_equity: 12000000,
            items: [
                { uid: "coa-3000", kode: "3-1000", nama: "Modal Pemilik", amount: 12000000, debit: 0, credit: 12000000 },
            ],
        },
        revenue: {
            total_revenue: 2500000,
            items: [
                { uid: "coa-4000", kode: "4-1000", nama: "Pendapatan Penjualan", amount: 2500000, debit: 0, credit: 2500000 },
            ],
        },
        expense: {
            total_expense: 1000000,
            items: [
                { uid: "coa-5000", kode: "5-1000", nama: "Beban Operasional", amount: 1000000, debit: 1000000, credit: 0 },
            ],
        },
        shu: { total: 1500000, berjalan: 1500000, lalu: 0 },
        is_balanced: true,
    };
}

export async function handleAccountingAssetsRoutes(req, res, pathname, reqUrl) {
    const user = getAuthUser(req);

    // ─── Chart of Accounts ──────────────────────────────────────────────────
    if (pathname === "/api/v1/chart-of-accounts/flat" && req.method === "GET") {
        const isPostable = reqUrl.searchParams.get("is_postable");
        const list = state.coaFlat.filter((a) => {
            if (isPostable === "true") return a.is_postable !== false;
            if (isPostable === "false") return a.is_postable === false;
            return true;
        });
        sendJson(res, 200, { status: "success", data: list });
        return true;
    }

    if (pathname === "/api/v1/chart-of-accounts" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: buildCoaTree() });
        return true;
    }

    if (pathname === "/api/v1/chart-of-accounts" && req.method === "POST") {
        const body = await readBody(req);
        const acc = {
            uid: nextId("coa"),
            kode: String(body.kode || "").trim(),
            nama: String(body.nama || "").trim(),
            tipe: body.tipe || "asset",
            saldo_normal: body.saldo_normal || "debit",
            parent_uid: body.parent_uid || null,
            is_active: body.is_active ?? true,
            is_postable: true,
            keterangan: body.keterangan || null,
        };
        state.coaFlat.push(acc);
        sendJson(res, 201, { status: "success", message: "Akun CoA berhasil dibuat.", data: acc });
        return true;
    }

    const coaDetailMatch = pathname.match(/^\/api\/v1\/chart-of-accounts\/([^/]+)$/);
    if (coaDetailMatch) {
        const idx = state.coaFlat.findIndex((a) => a.uid === coaDetailMatch[1]);
        if (idx === -1) return sendJson(res, 404, { status: "error", message: "Akun tidak ditemukan." }), true;
        if (req.method === "GET") return sendJson(res, 200, { status: "success", data: state.coaFlat[idx] }), true;
        if (req.method === "PUT") {
            const body = await readBody(req);
            state.coaFlat[idx] = { ...state.coaFlat[idx], ...body };
            return sendJson(res, 200, { status: "success", message: "Akun diperbarui.", data: state.coaFlat[idx] }), true;
        }
        if (req.method === "DELETE") {
            state.coaFlat.splice(idx, 1);
            return sendJson(res, 200, { status: "success", message: "Akun dihapus." }), true;
        }
    }

    // ─── Manual Journals ────────────────────────────────────────────────────
    if (pathname === "/api/v1/manual-journals" && req.method === "GET") {
        const search = (reqUrl.searchParams.get("search") || "").toLowerCase();
        const status = reqUrl.searchParams.get("status");
        const filtered = state.manualJournals.filter((j) => {
            if (search && !j.reference_number.toLowerCase().includes(search) && !(j.description || "").toLowerCase().includes(search)) return false;
            if (status && status !== "all" && j.status !== status) return false;
            return true;
        });
        sendJson(res, 200, { status: "success", ...paginate(filtered, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/manual-journals" && req.method === "POST") {
        const body = await readBody(req);
        const uid = nextId("mj");
        const lines = (body.lines || []).map((l, idx) => ({
            id: `${uid}-l-${idx + 1}`,
            ...l,
            account: state.coaFlat.find((a) => a.uid === l.chart_of_account_uid) || null,
        }));
        const mj = {
            uid,
            reference_number: `MJ-202612-${String(state.wave6Counter).padStart(3, "0")}`,
            transaction_date: body.transaction_date || new Date().toISOString(),
            description: body.description || "Jurnal Manual",
            status: body.status || "draft",
            created_by: user.uid,
            creator: { uid: user.uid, name: user.name, username: user.username },
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            lines,
        };
        state.manualJournals.unshift(mj);
        sendJson(res, 201, { status: "success", message: "Jurnal manual disimpan.", data: mj });
        return true;
    }

    const mjDetailMatch = pathname.match(/^\/api\/v1\/manual-journals\/([^/]+)$/);
    if (mjDetailMatch) {
        const idx = state.manualJournals.findIndex((j) => j.uid === mjDetailMatch[1]);
        if (idx === -1) return sendJson(res, 404, { status: "error", message: "Jurnal tidak ditemukan." }), true;
        if (req.method === "GET") return sendJson(res, 200, { status: "success", data: state.manualJournals[idx] }), true;
        if (req.method === "PUT") {
            const body = await readBody(req);
            state.manualJournals[idx] = { ...state.manualJournals[idx], ...body, updated_at: new Date().toISOString() };
            return sendJson(res, 200, { status: "success", message: "Jurnal diperbarui.", data: state.manualJournals[idx] }), true;
        }
        if (req.method === "DELETE") {
            state.manualJournals[idx].status = "voided";
            return sendJson(res, 200, { status: "success", message: "Jurnal dibatalkan." }), true;
        }
    }

    // ─── Mappings & Parent Categories ───────────────────────────────────────
    if (pathname === "/api/v1/coa-mappings" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: state.coaMappings });
        return true;
    }
    if (pathname === "/api/v1/coa-mappings" && req.method === "PUT") {
        const body = await readBody(req);
        if (Array.isArray(body.mappings)) state.coaMappings = body.mappings;
        sendJson(res, 200, { status: "success", message: "Mapping CoA disimpan.", data: null });
        return true;
    }

    if (pathname === "/api/v1/coa-counterpart-mappings" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: state.counterpartMappings });
        return true;
    }
    if (pathname === "/api/v1/coa-counterpart-mappings" && req.method === "POST") {
        const body = await readBody(req);
        const item = {
            uid: nextId("cpm"),
            ...body,
            coa: state.coaFlat.find((a) => a.uid === body.coa_uid) || null,
            counterpart: state.coaFlat.find((a) => a.uid === body.counterpart_coa_uid) || null,
        };
        state.counterpartMappings.unshift(item);
        sendJson(res, 201, { status: "success", data: item });
        return true;
    }

    if (pathname === "/api/v1/parent-categories" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: state.parentCategories });
        return true;
    }

    // ─── Balance Sheet, General Ledger & Unbalanced ─────────────────────────
    if (pathname === "/api/v1/reports/balance-sheet" && req.method === "GET") {
        const asOfDate = reqUrl.searchParams.get("as_of_date") || new Date().toISOString().slice(0, 10);
        sendJson(res, 200, { status: "success", data: buildBalanceSheet(asOfDate) });
        return true;
    }

    if (pathname === "/api/v1/reports/general-ledger/unbalanced" && req.method === "GET") {
        sendJson(res, 200, { status: "success", ...paginate(state.unbalancedEntries, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/reports/general-ledger/balance-entry" && req.method === "POST") {
        const body = await readBody(req);
        state.unbalancedEntries = state.unbalancedEntries.filter((e) => e.uid !== body.unbalanced_uid);
        sendJson(res, 200, { status: "success", message: "Entry balancing berhasil dibuat." });
        return true;
    }

    if (pathname === "/api/v1/reports/general-ledger" && req.method === "GET") {
        sendJson(res, 200, { status: "success", ...paginate(state.generalLedger, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/ledger/backfill" && req.method === "POST") {
        state.backfillStatus = { status: "completed", rows: state.generalLedger.length, finished_at: new Date().toISOString() };
        sendJson(res, 200, { status: "success", data: { status: "queued" } });
        return true;
    }

    if (pathname === "/api/v1/ledger/backfill/status" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: state.backfillStatus });
        return true;
    }

    // ─── Asset Categories ───────────────────────────────────────────────────
    if (pathname === "/api/v1/asset-categories" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: state.assetCategories });
        return true;
    }

    if (pathname === "/api/v1/asset-categories" && req.method === "POST") {
        const body = await readBody(req);
        const cat = {
            uid: nextId("acat"),
            kode: body.kode || `KAT-AST-${state.wave6Counter}`,
            nama: String(body.nama || "").trim(),
            keterangan: body.keterangan || null,
            assets_count: 0,
            coa_asset_uid: body.coa_asset_uid || "coa-1210",
            coa_akumulasi_penyusutan_uid: body.coa_akumulasi_penyusutan_uid || "coa-1290",
            coa_beban_penyusutan_uid: body.coa_beban_penyusutan_uid || "coa-5210",
            coa_asset: state.coaFlat[3],
            coa_akumulasi_penyusutan: state.coaFlat[4],
            coa_beban_penyusutan: state.coaFlat[9],
        };
        state.assetCategories.push(cat);
        sendJson(res, 201, { status: "success", message: "Kategori aset dibuat.", data: cat });
        return true;
    }

    // ─── Assets ─────────────────────────────────────────────────────────────
    if (pathname === "/api/v1/assets/summary" && req.method === "GET") {
        const totalHarga = state.assets.reduce((s, a) => s + Number(a.harga_perolehan || 0), 0);
        const totalSusut = state.assets.reduce((s, a) => s + Number(a.total_penyusutan || 0), 0);
        const totalBuku = state.assets.reduce((s, a) => s + Number(a.nilai_buku || 0), 0);
        sendJson(res, 200, {
            status: "success",
            data: {
                total_harga_perolehan: totalHarga,
                total_penyusutan: totalSusut,
                total_nilai_buku: totalBuku,
                total_aset_aktif: state.assets.filter((a) => a.status === "aktif").length,
                total_aset_habis_susut: state.assets.filter((a) => a.status === "habis_susut").length,
                total_aset_dijual: state.assets.filter((a) => a.status === "dijual").length,
            },
        });
        return true;
    }

    if (pathname === "/api/v1/assets/penyusutan/bulk" && req.method === "POST") {
        const body = await readBody(req);
        const created = [];
        for (const it of body.items || []) {
            const ast = state.assets.find((a) => a.uid === it.asset_uid);
            if (!ast) continue;
            const nom = Number(it.nominal || 0);
            const p = {
                uid: nextId("pys"),
                nomor_transaksi: `PYS-${state.wave6Counter}`,
                tanggal: body.tanggal,
                nominal: nom,
                keterangan: it.keterangan || null,
            };
            ast.total_penyusutan = Number(ast.total_penyusutan || 0) + nom;
            ast.nilai_buku = Math.max(0, Number(ast.harga_perolehan) - ast.total_penyusutan);
            ast.can_delete = false;
            ast.penyusutan = [p, ...(ast.penyusutan || [])];
            created.push(p);
        }
        sendJson(res, 201, { status: "success", data: created, total_processed: created.length });
        return true;
    }

    const pysDeleteMatch = pathname.match(/^\/api\/v1\/assets\/penyusutan\/([^/]+)$/);
    if (pysDeleteMatch && req.method === "DELETE") {
        for (const ast of state.assets) {
            const idx = (ast.penyusutan || []).findIndex((p) => p.uid === pysDeleteMatch[1]);
            if (idx !== -1) {
                const removed = ast.penyusutan.splice(idx, 1)[0];
                ast.total_penyusutan = Math.max(0, Number(ast.total_penyusutan) - Number(removed.nominal));
                ast.nilai_buku = Number(ast.harga_perolehan) - ast.total_penyusutan;
            }
        }
        sendJson(res, 200, { status: "success", message: "Log penyusutan dibatalkan." });
        return true;
    }

    if (pathname === "/api/v1/assets" && req.method === "GET") {
        sendJson(res, 200, { status: "success", ...paginate(state.assets, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/assets" && req.method === "POST") {
        const body = await readBody(req);
        const cat = state.assetCategories.find((c) => c.uid === body.asset_category_uid) || state.assetCategories[0];
        const harga = Number(body.harga_perolehan || 0);
        const susutAwal = Number(body.akumulasi_penyusutan_awal || 0);
        const ast = {
            uid: nextId("ast"),
            nomor_aset: `AST-${String(state.wave6Counter).padStart(3, "0")}`,
            kode_aset: body.kode_aset || null,
            nama: String(body.nama || "").trim(),
            asset_category_uid: cat?.uid,
            category: cat,
            tanggal_perolehan: body.tanggal_perolehan,
            harga_perolehan: harga,
            nilai_residu: Number(body.nilai_residu || 0),
            total_penyusutan: susutAwal,
            nilai_buku: Math.max(0, harga - susutAwal),
            sumber_perolehan: body.sumber_perolehan || "kas",
            cash_account_uid: body.cash_account_uid || null,
            cashAccount: state.cashAccounts.find((c) => c.uid === body.cash_account_uid) || null,
            status: "aktif",
            can_delete: susutAwal === 0,
            catatan: body.catatan || null,
            penyusutan: [],
            created_at: new Date().toISOString(),
        };
        state.assets.unshift(ast);
        sendJson(res, 201, { status: "success", message: "Aset dicatat.", data: ast });
        return true;
    }

    const astActionMatch = pathname.match(/^\/api\/v1\/assets\/([^/]+)\/(sell|penyusutan)$/);
    if (astActionMatch) {
        const ast = state.assets.find((a) => a.uid === astActionMatch[1]);
        if (!ast) return sendJson(res, 404, { status: "error", message: "Aset tidak ditemukan." }), true;
        const action = astActionMatch[2];
        if (action === "penyusutan" && req.method === "GET") {
            return sendJson(res, 200, { status: "success", data: ast.penyusutan || [] }), true;
        }
        if (action === "penyusutan" && req.method === "POST") {
            const body = await readBody(req);
            const nom = Number(body.nominal || 0);
            const p = {
                uid: nextId("pys"),
                nomor_transaksi: `PYS-${state.wave6Counter}`,
                tanggal: body.tanggal,
                nominal: nom,
                keterangan: body.keterangan || null,
            };
            ast.total_penyusutan = Number(ast.total_penyusutan || 0) + nom;
            ast.nilai_buku = Math.max(0, Number(ast.harga_perolehan) - ast.total_penyusutan);
            ast.can_delete = false;
            ast.penyusutan = [p, ...(ast.penyusutan || [])];
            return sendJson(res, 201, { status: "success", message: "Penyusutan dicatat.", data: p }), true;
        }
        if (action === "sell" && req.method === "POST") {
            const body = await readBody(req);
            ast.status = "dijual";
            ast.tanggal_jual = body.tanggal_jual;
            ast.nominal_jual = Number(body.nominal_jual || 0);
            ast.jualCashAccount = state.cashAccounts.find((c) => c.uid === body.cash_account_uid) || null;
            ast.catatan_jual = body.catatan || null;
            ast.can_delete = false;
            return sendJson(res, 200, { status: "success", message: "Aset berhasil dijual.", data: ast }), true;
        }
    }

    const astDetailMatch = pathname.match(/^\/api\/v1\/assets\/([^/]+)$/);
    if (astDetailMatch) {
        const idx = state.assets.findIndex((a) => a.uid === astDetailMatch[1]);
        if (idx === -1) return sendJson(res, 404, { status: "error", message: "Aset tidak ditemukan." }), true;
        if (req.method === "GET") return sendJson(res, 200, { status: "success", data: state.assets[idx] }), true;
        if (req.method === "PUT") {
            const body = await readBody(req);
            state.assets[idx] = { ...state.assets[idx], ...body };
            return sendJson(res, 200, { status: "success", message: "Aset diperbarui.", data: state.assets[idx] }), true;
        }
        if (req.method === "DELETE") {
            state.assets.splice(idx, 1);
            return sendJson(res, 200, { status: "success", message: "Aset dihapus." }), true;
        }
    }

    return false;
}
