import { paginate, readBody, readFormOrJson, sendJson } from "../helpers.mjs";
import { getAuthUser, state } from "../state.mjs";

function getStoreUid(req) {
    return req.headers["x-store-uid"] || state.storesList[0]?.uid || "store-1";
}

function getSettingValue(storeUid, key, fallback = "false") {
    const list = state.settingsByStore[storeUid] || state.settingsByStore.default || [];
    const found = list.find((s) => s.key === key);
    return found ? String(found.value ?? "") : fallback;
}

function overlayProductForStore(prod, storeUid) {
    const storeOverrides = state.productStores[prod.uid] || [];
    const override = storeOverrides.find((o) => o.store_uid === storeUid);
    if (!override) {
        return {
            ...prod,
            product_stores: storeOverrides,
        };
    }
    return {
        ...prod,
        harga: override.harga_jual ?? prod.harga,
        harga_jual: override.harga_jual ?? prod.harga_jual,
        harga_beli: override.harga_beli ?? prod.harga_beli,
        margin: override.margin ?? prod.margin,
        stok: override.stok ?? prod.stok,
        is_grosir: override.is_grosir ?? prod.is_grosir,
        harga_grosir: override.harga_grosir ?? prod.harga_grosir,
        min_qty_grosir: override.min_qty_grosir ?? prod.min_qty_grosir,
        product_stores: storeOverrides,
    };
}

function filterAndSortProducts(items, searchParams) {
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const status = searchParams.get("status");
    const includeArchived =
        searchParams.get("include_archived") === "1" ||
        searchParams.get("include_archived") === "true";
    const categoryUid = searchParams.get("category_uid");
    const brandUid = searchParams.get("brand_uid");
    const isJasa = searchParams.get("is_jasa");
    const isRaw = searchParams.get("is_raw_material");
    const sortBy = searchParams.get("sort_by");
    const sortOrder = searchParams.get("sort_order") === "desc" ? -1 : 1;

    const filtered = items.filter((p) => {
        if (!includeArchived && status !== "archived" && p.status === "archived") {
            return false;
        }
        if (status && status !== "all" && p.status !== status) {
            return false;
        }
        if (categoryUid && p.category_uid !== categoryUid) return false;
        if (brandUid && p.brand_uid !== brandUid) return false;
        if (isJasa === "1" && !p.is_jasa) return false;
        if (isJasa === "0" && p.is_jasa) return false;
        if (isRaw === "1" && !p.is_raw_material) return false;
        if (isRaw === "0" && p.is_raw_material) return false;
        if (search) {
            const hay = `${p.nama || ""} ${p.barcode || ""} ${p.merek || ""}`.toLowerCase();
            if (!hay.includes(search)) return false;
        }
        return true;
    });

    if (sortBy) {
        filtered.sort((a, b) => {
            const va = a[sortBy] ?? "";
            const vb = b[sortBy] ?? "";
            if (typeof va === "number" && typeof vb === "number") {
                return (va - vb) * sortOrder;
            }
            return String(va).localeCompare(String(vb)) * sortOrder;
        });
    }

    return filtered;
}

function handleSimpleCrud(req, res, pathname, reqUrl, config) {
    const { basePath, collectionKey, entityLabel, onCreate, onUpdate } = config;
    const list = state[collectionKey];

    if (pathname === basePath && req.method === "GET") {
        const search = (reqUrl.searchParams.get("search") || "").trim().toLowerCase();
        const tipe = reqUrl.searchParams.get("tipe") || "";
        const filtered = list.filter((item) => {
            if (tipe && item.tipe !== tipe) return false;
            if (!search) return true;
            const hay = `${item.nama || ""} ${item.simbol || ""} ${item.email || ""}`.toLowerCase();
            return hay.includes(search);
        });
        sendJson(res, 200, { status: "success", ...paginate(filtered, reqUrl.searchParams) });
        return true;
    }

    if (pathname === basePath && req.method === "POST") {
        return readBody(req).then((body) => {
            const created = onCreate(body, list);
            list.unshift(created);
            sendJson(res, 201, {
                status: "success",
                message: `${entityLabel} berhasil ditambahkan.`,
                data: created,
            });
            return true;
        });
    }

    const detailRegex = new RegExp(`^${basePath}/([^/]+)$`);
    const match = pathname.match(detailRegex);
    if (!match) return false;
    const uid = match[1];

    if (req.method === "PUT" || req.method === "PATCH") {
        return readBody(req).then((body) => {
            const idx = list.findIndex((item) => item.uid === uid);
            if (idx === -1) {
                sendJson(res, 404, { status: "error", message: `${entityLabel} tidak ditemukan.` });
                return true;
            }
            list[idx] = onUpdate ? onUpdate(list[idx], body) : { ...list[idx], ...body };
            sendJson(res, 200, {
                status: "success",
                message: `${entityLabel} berhasil diperbarui.`,
                data: list[idx],
            });
            return true;
        });
    }

    if (req.method === "DELETE") {
        const idx = list.findIndex((item) => item.uid === uid);
        if (idx === -1) {
            sendJson(res, 404, { status: "error", message: `${entityLabel} tidak ditemukan.` });
            return true;
        }
        list.splice(idx, 1);
        sendJson(res, 200, {
            status: "success",
            message: `${entityLabel} berhasil dihapus.`,
        });
        return true;
    }

    return false;
}

export async function handleMasterCatalogRoutes(req, res, pathname, reqUrl) {
    const storeUid = getStoreUid(req);
    const user = getAuthUser(req);

    // ─── Categories, Brands, Units, Suppliers ────────────────────────────────
    const catHandled = await handleSimpleCrud(req, res, pathname, reqUrl, {
        basePath: "/api/v1/categories",
        collectionKey: "categories",
        entityLabel: "Kategori",
        onCreate: (b) => ({
            uid: `cat-${Date.now()}`,
            nama: b.nama || "Kategori Baru",
            deskripsi: b.deskripsi || null,
        }),
    });
    if (catHandled) return true;

    const brandHandled = await handleSimpleCrud(req, res, pathname, reqUrl, {
        basePath: "/api/v1/brands",
        collectionKey: "brands",
        entityLabel: "Brand",
        onCreate: (b) => ({
            uid: `brand-${Date.now()}`,
            nama: b.nama || "Brand Baru",
            deskripsi: b.deskripsi || null,
        }),
    });
    if (brandHandled) return true;

    const unitHandled = await handleSimpleCrud(req, res, pathname, reqUrl, {
        basePath: "/api/v1/units",
        collectionKey: "units",
        entityLabel: "Satuan",
        onCreate: (b) => ({
            uid: `unit-${Date.now()}`,
            nama: b.nama || "Satuan Baru",
            simbol: b.simbol || "unit",
            tipe: b.tipe || "kuantitas",
            deskripsi: b.deskripsi || null,
        }),
    });
    if (unitHandled) return true;

    if (pathname === "/api/v1/inventory/suppliers/all" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: state.suppliers });
        return true;
    }

    const supHandled = await handleSimpleCrud(req, res, pathname, reqUrl, {
        basePath: "/api/v1/inventory/suppliers",
        collectionKey: "suppliers",
        entityLabel: "Supplier",
        onCreate: (b) => ({
            uid: `sup-${Date.now()}`,
            nama: b.nama || "Supplier Baru",
            email: b.email || null,
            nomor_telepon: b.nomor_telepon || null,
            alamat: b.alamat || null,
        }),
    });
    if (supHandled) return true;

    // ─── Supplier Sales ──────────────────────────────────────────────────────
    if (pathname === "/api/v1/supplier-sales/all" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: state.supplierSales });
        return true;
    }

    if (pathname === "/api/v1/supplier-sales" && req.method === "GET") {
        const search = (reqUrl.searchParams.get("search") || "").trim().toLowerCase();
        const supUid = reqUrl.searchParams.get("supplier_uid") || "";
        const filtered = state.supplierSales.filter((s) => {
            if (supUid && s.supplier_uid !== supUid) return false;
            if (search && !String(s.nama || "").toLowerCase().includes(search)) return false;
            return true;
        });
        sendJson(res, 200, { status: "success", ...paginate(filtered, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/supplier-sales" && req.method === "POST") {
        const body = await readBody(req);
        const supplier = state.suppliers.find((s) => s.uid === body.supplier_uid) || null;
        const created = {
            uid: `ss-${Date.now()}`,
            supplier_uid: body.supplier_uid,
            supplier: supplier ? { uid: supplier.uid, nama: supplier.nama } : null,
            nama: body.nama || "Sales Baru",
            keterangan: body.keterangan || null,
            status: body.status || "active",
            items: [],
        };
        state.supplierSales.unshift(created);
        sendJson(res, 201, { status: "success", message: "Sales berhasil ditambahkan.", data: created });
        return true;
    }

    const ssItemsMatch = pathname.match(/^\/api\/v1\/supplier-sales\/([^/]+)\/items$/);
    if (ssItemsMatch && req.method === "POST") {
        const sale = state.supplierSales.find((s) => s.uid === ssItemsMatch[1]);
        if (!sale) {
            sendJson(res, 404, { status: "error", message: "Sales tidak ditemukan." });
            return true;
        }
        const body = await readBody(req);
        const product = state.products.find((p) => p.uid === body.product_uid) || null;
        const item = {
            uid: `ssi-${Date.now()}`,
            product_uid: body.product_uid,
            harga_estimasi: Number(body.harga_estimasi || 0),
            product,
        };
        sale.items.push(item);
        sendJson(res, 201, { status: "success", data: item });
        return true;
    }

    const ssItemDetailMatch = pathname.match(/^\/api\/v1\/supplier-sales\/([^/]+)\/items\/([^/]+)$/);
    if (ssItemDetailMatch) {
        const sale = state.supplierSales.find((s) => s.uid === ssItemDetailMatch[1]);
        if (!sale) {
            sendJson(res, 404, { status: "error", message: "Sales tidak ditemukan." });
            return true;
        }
        if (req.method === "PUT" || req.method === "PATCH") {
            const body = await readBody(req);
            const item = sale.items.find((i) => i.product_uid === ssItemDetailMatch[2]);
            if (item) {
                item.harga_estimasi = Number(body.harga_estimasi ?? item.harga_estimasi);
            }
            sendJson(res, 200, { status: "success", data: item });
            return true;
        }
        if (req.method === "DELETE") {
            sale.items = sale.items.filter((i) => i.product_uid !== ssItemDetailMatch[2]);
            sendJson(res, 200, { status: "success", message: "Item dihapus." });
            return true;
        }
    }

    const ssDetailMatch = pathname.match(/^\/api\/v1\/supplier-sales\/([^/]+)$/);
    if (ssDetailMatch) {
        const idx = state.supplierSales.findIndex((s) => s.uid === ssDetailMatch[1]);
        if (req.method === "GET") {
            if (idx === -1) {
                sendJson(res, 404, { status: "error", message: "Sales tidak ditemukan." });
                return true;
            }
            sendJson(res, 200, { status: "success", data: state.supplierSales[idx] });
            return true;
        }
        if (req.method === "PUT" || req.method === "PATCH") {
            if (idx === -1) {
                sendJson(res, 404, { status: "error", message: "Sales tidak ditemukan." });
                return true;
            }
            const body = await readBody(req);
            const supplier = body.supplier_uid
                ? state.suppliers.find((s) => s.uid === body.supplier_uid) || state.supplierSales[idx].supplier
                : state.supplierSales[idx].supplier;
            state.supplierSales[idx] = { ...state.supplierSales[idx], ...body, supplier };
            sendJson(res, 200, { status: "success", data: state.supplierSales[idx] });
            return true;
        }
        if (req.method === "DELETE") {
            if (idx !== -1) state.supplierSales.splice(idx, 1);
            sendJson(res, 200, { status: "success", message: "Sales dihapus." });
            return true;
        }
    }

    // ─── Members extra routes ────────────────────────────────────────────────
    if (pathname === "/api/v1/members/all" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: state.members });
        return true;
    }

    const memberCreateCheck = pathname === "/api/v1/members" && req.method === "POST";
    if (memberCreateCheck) {
        const body = await readBody(req);
        const member = {
            uid: `mem-${Date.now()}`,
            kode: body.kode || `MBR-${String(state.members.length + 1).padStart(3, "0")}`,
            nama: body.nama || "Member Baru",
            nomor_telepon: body.nomor_telepon || body.telepon || "",
            telepon: body.nomor_telepon || body.telepon || "",
            email: body.email || "",
            alamat: body.alamat || "",
            jenis_kelamin: body.jenis_kelamin || null,
            poin: Number(body.poin ?? 0),
            hutang: 0,
            status: body.status || "active",
        };
        state.members.push(member);
        sendJson(res, 201, { status: "success", data: member });
        return true;
    }

    const memberDetailMatch = pathname.match(/^\/api\/v1\/members\/([^/]+)$/);
    if (memberDetailMatch && (req.method === "PUT" || req.method === "PATCH")) {
        const idx = state.members.findIndex((m) => m.uid === memberDetailMatch[1]);
        if (idx === -1) {
            sendJson(res, 404, { status: "error", message: "Member tidak ditemukan." });
            return true;
        }
        const body = await readBody(req);
        state.members[idx] = {
            ...state.members[idx],
            ...body,
            poin: body.poin !== undefined ? Number(body.poin) : state.members[idx].poin,
        };
        sendJson(res, 200, { status: "success", data: state.members[idx] });
        return true;
    }

    if (memberDetailMatch && req.method === "DELETE") {
        const idx = state.members.findIndex((m) => m.uid === memberDetailMatch[1]);
        if (idx !== -1) state.members.splice(idx, 1);
        sendJson(res, 200, { status: "success", message: "Member dihapus." });
        return true;
    }

    // ─── Catalog & Products ──────────────────────────────────────────────────
    if (pathname === "/api/v1/products/catalog/match" && req.method === "GET") {
        const nama = (reqUrl.searchParams.get("nama") || "").trim().toLowerCase();
        const matches = nama
            ? state.products
                  .filter((p) => p.status !== "archived" && p.nama.toLowerCase().includes(nama))
                  .slice(0, 3)
                  .map((p) => ({
                      uid: p.uid,
                      nama: p.nama,
                      barcode: p.barcode || null,
                      harga_jual: p.harga_jual ?? p.harga,
                      harga_beli: p.harga_beli ?? 0,
                      category: p.category?.nama || null,
                      brand: p.brand?.nama || p.merek || null,
                      similarity: p.nama.toLowerCase() === nama ? 1 : 0.72,
                  }))
            : [];
        sendJson(res, 200, { status: "success", query: nama, threshold: 0.4, matches });
        return true;
    }

    if (pathname === "/api/v1/products/catalog" && req.method === "GET") {
        const withStores = state.products.map((p) => ({
            ...p,
            product_stores: state.productStores[p.uid] || [],
            created_by_toko: state.storesList[0] || { uid: "store-1", nama: "Miset Konveksi" },
            created_by_user: { uid: user.uid, name: user.name },
        }));
        const filtered = filterAndSortProducts(withStores, reqUrl.searchParams);
        sendJson(res, 200, { status: "success", ...paginate(filtered, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/products" && req.method === "GET") {
        const overlaid = state.products.map((p) => overlayProductForStore(p, storeUid));
        const filtered = filterAndSortProducts(overlaid, reqUrl.searchParams);
        sendJson(res, 200, { status: "success", ...paginate(filtered, reqUrl.searchParams) });
        return true;
    }

    if (pathname === "/api/v1/products" && req.method === "POST") {
        const body = await readFormOrJson(req);
        const uid = `prod-${Date.now()}`;
        const hargaJual = Number(body.harga_jual ?? body.harga ?? 0);
        const isGrosir = body.is_grosir === "1" || body.is_grosir === true;
        const isJasa = body.is_jasa === "1" || body.is_jasa === true;
        const isRaw = body.is_raw_material === "1" || body.is_raw_material === true;
        const cat = state.categories.find((c) => c.uid === body.category_uid) || null;
        const brand = state.brands.find((b) => b.uid === body.brand_uid) || null;
        const unit = state.units.find((u) => u.uid === body.unit_uid) || null;

        const product = {
            uid,
            nama: body.nama || "Produk Baru",
            merek: body.merek || brand?.nama || "Umum",
            barcode: body.barcode || `SKU-${Date.now()}`,
            harga: hargaJual,
            harga_jual: hargaJual,
            harga_beli: Number(body.harga_beli ?? 0),
            harga_beli_avg: Number(body.harga_beli ?? 0),
            margin: Number(body.margin ?? 0),
            stok: Number(body.stok ?? 0),
            is_grosir: isGrosir,
            harga_grosir: isGrosir && body.harga_grosir ? Number(body.harga_grosir) : null,
            min_qty_grosir: isGrosir && body.min_qty_grosir ? Number(body.min_qty_grosir) : null,
            is_jasa: isJasa,
            is_raw_material: isRaw,
            category_uid: body.category_uid || null,
            category: cat,
            brand_uid: body.brand_uid || null,
            brand,
            unit_uid: body.unit_uid || null,
            unit,
            satuan: body.satuan || unit?.simbol || "pcs",
            status: body.status || "active",
            product_stores: [],
        };
        state.products.unshift(product);
        sendJson(res, 201, {
            status: "success",
            message: "Produk berhasil ditambahkan!",
            data: product,
        });
        return true;
    }

    // Product stores bulk assignment
    const prodStoresBulkMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)\/stores\/bulk$/);
    if (prodStoresBulkMatch && req.method === "POST") {
        const prodUid = prodStoresBulkMatch[1];
        const prod = state.products.find((p) => p.uid === prodUid);
        if (!prod) {
            sendJson(res, 404, { status: "error", message: "Produk tidak ditemukan." });
            return true;
        }
        const body = await readBody(req);
        const assignments = Array.isArray(body.assignments) ? body.assignments : [];
        state.productStores[prodUid] = assignments.map((a) => ({
            uid: `ps-${prodUid}-${a.store_uid}`,
            product_uid: prodUid,
            store_uid: a.store_uid,
            harga_jual: Number(a.harga_jual ?? prod.harga_jual ?? prod.harga ?? 0),
            harga_beli: Number(a.harga_beli ?? prod.harga_beli ?? 0),
            stok: Number(a.stok ?? prod.stok ?? 0),
            is_grosir: Boolean(a.is_grosir),
            harga_grosir: a.harga_grosir != null ? Number(a.harga_grosir) : null,
            min_qty_grosir: a.min_qty_grosir != null ? Number(a.min_qty_grosir) : null,
            margin: prod.margin ?? 0,
            status: "active",
        }));
        sendJson(res, 200, { status: "success", data: state.productStores[prodUid] });
        return true;
    }

    const prodStoreDetailMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)\/stores\/([^/]+)$/);
    if (prodStoreDetailMatch) {
        const [, prodUid, targetStoreUid] = prodStoreDetailMatch;
        if (req.method === "PATCH") {
            const activeStore = state.storesList.find((s) => s.uid === targetStoreUid);
            const isBranch = activeStore ? !activeStore.is_central : targetStoreUid !== "store-1";
            if (isBranch && getSettingValue(targetStoreUid, "branch_can_edit_product_price", "false") !== "true") {
                sendJson(res, 403, {
                    status: "error",
                    message: "Perubahan harga produk di cabang dinonaktifkan oleh Pusat.",
                });
                return true;
            }
            const body = await readBody(req);
            if (!state.productStores[prodUid]) state.productStores[prodUid] = [];
            const list = state.productStores[prodUid];
            const idx = list.findIndex((o) => o.store_uid === targetStoreUid);
            const baseProd = state.products.find((p) => p.uid === prodUid);
            const updated = {
                uid: `ps-${prodUid}-${targetStoreUid}`,
                product_uid: prodUid,
                store_uid: targetStoreUid,
                harga_jual: body.harga_jual ?? baseProd?.harga_jual ?? baseProd?.harga ?? 0,
                harga_beli: body.harga_beli ?? baseProd?.harga_beli ?? 0,
                stok: body.stok ?? baseProd?.stok ?? 0,
                is_grosir: body.is_grosir ?? baseProd?.is_grosir ?? false,
                harga_grosir: body.harga_grosir ?? baseProd?.harga_grosir ?? null,
                min_qty_grosir: body.min_qty_grosir ?? baseProd?.min_qty_grosir ?? null,
                margin: body.margin ?? baseProd?.margin ?? 0,
                status: "active",
            };
            if (idx === -1) list.push(updated);
            else list[idx] = { ...list[idx], ...updated };
            sendJson(res, 200, { status: "success", data: updated });
            return true;
        }
        if (req.method === "DELETE") {
            state.productStores[prodUid] = (state.productStores[prodUid] || []).filter(
                (o) => o.store_uid !== targetStoreUid
            );
            sendJson(res, 200, { status: "success", message: "Produk dihapus dari toko." });
            return true;
        }
    }

    const prodStoresMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)\/stores$/);
    if (prodStoresMatch) {
        const prodUid = prodStoresMatch[1];
        if (req.method === "GET") {
            sendJson(res, 200, { status: "success", data: state.productStores[prodUid] || [] });
            return true;
        }
        if (req.method === "POST") {
            const body = await readBody(req);
            if (!state.productStores[prodUid]) state.productStores[prodUid] = [];
            const entry = {
                uid: `ps-${prodUid}-${body.store_uid}`,
                product_uid: prodUid,
                store_uid: body.store_uid,
                harga_jual: Number(body.harga_jual ?? 0),
                harga_beli: Number(body.harga_beli ?? 0),
                stok: Number(body.stok ?? 0),
                margin: Number(body.margin ?? 0),
                status: body.status || "active",
            };
            state.productStores[prodUid].push(entry);
            sendJson(res, 201, { status: "success", data: entry });
            return true;
        }
    }

    const prodStatusMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)\/status$/);
    if (prodStatusMatch && req.method === "PATCH") {
        const prod = state.products.find((p) => p.uid === prodStatusMatch[1]);
        if (!prod) {
            sendJson(res, 404, { status: "error", message: "Produk tidak ditemukan." });
            return true;
        }
        const body = await readBody(req);
        prod.status = body.status === "inactive" ? "inactive" : "active";
        sendJson(res, 200, { status: "success", data: prod });
        return true;
    }

    const prodUnarchiveMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)\/unarchive$/);
    if (prodUnarchiveMatch && req.method === "POST") {
        const prod = state.products.find((p) => p.uid === prodUnarchiveMatch[1]);
        if (!prod) {
            sendJson(res, 404, { status: "error", message: "Produk tidak ditemukan." });
            return true;
        }
        const body = await readBody(req);
        prod.status = "active";
        if (body.barcode) prod.barcode = body.barcode;
        sendJson(res, 200, { status: "success", data: prod });
        return true;
    }

    const prodUpdateMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)$/);
    if (prodUpdateMatch && prodUpdateMatch[1] !== "sync" && prodUpdateMatch[1] !== "price-logs") {
        const prod = state.products.find((p) => p.uid === prodUpdateMatch[1]);
        if (req.method === "POST" || req.method === "PUT" || req.method === "PATCH") {
            if (!prod) {
                sendJson(res, 404, { status: "error", message: "Produk tidak ditemukan." });
                return true;
            }
            const body = await readFormOrJson(req);
            if (body.nama !== undefined) prod.nama = body.nama;
            if (body.barcode !== undefined) prod.barcode = body.barcode;
            if (body.harga_jual !== undefined) {
                prod.harga = Number(body.harga_jual);
                prod.harga_jual = Number(body.harga_jual);
            }
            if (body.harga_beli !== undefined) prod.harga_beli = Number(body.harga_beli);
            if (body.margin !== undefined) prod.margin = Number(body.margin);
            if (body.status !== undefined) prod.status = body.status;
            if (body.is_grosir !== undefined) {
                prod.is_grosir = body.is_grosir === "1" || body.is_grosir === true;
            }
            if (body.harga_grosir !== undefined) prod.harga_grosir = Number(body.harga_grosir);
            if (body.min_qty_grosir !== undefined) prod.min_qty_grosir = Number(body.min_qty_grosir);
            sendJson(res, 200, {
                status: "success",
                message: "Produk berhasil diperbarui!",
                data: prod,
            });
            return true;
        }
        if (req.method === "DELETE") {
            if (prod) prod.status = "archived";
            sendJson(res, 200, { status: "success", message: "Produk master berhasil dihapus." });
            return true;
        }
    }

    // ─── Manual Stock Adjustment ─────────────────────────────────────────────
    if (pathname === "/api/v1/inventory/adjustment" && req.method === "POST") {
        const body = await readBody(req);
        const prod = state.products.find((p) => p.uid === body.product_uid);
        if (!prod) {
            sendJson(res, 404, { status: "error", message: "Produk tidak ditemukan." });
            return true;
        }
        const delta = Number(body.kuantitas || 0);
        prod.stok = Math.max(0, Number((Number(prod.stok || 0) + delta).toFixed(4)));
        sendJson(res, 200, {
            status: "success",
            message: "Penyesuaian stok berhasil.",
            data: prod,
        });
        return true;
    }

    return false;
}
