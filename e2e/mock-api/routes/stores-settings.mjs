import { paginate, readBody, sendJson } from "../helpers.mjs";
import { state } from "../state.mjs";

export async function handleStoresSettingsRoutes(req, res, pathname, reqUrl) {
    if (pathname === "/api/v1/stores" && req.method === "GET") {
        const search = (reqUrl.searchParams.get("search") || "").toLowerCase();
        const status = reqUrl.searchParams.get("status");
        const filtered = state.storesList.filter((s) => {
            if (search && !s.nama.toLowerCase().includes(search) && !(s.kode || "").toLowerCase().includes(search)) {
                return false;
            }
            if (status && status !== "all" && s.status !== status) {
                return false;
            }
            return true;
        });
        const paged = paginate(filtered, reqUrl.searchParams);
        sendJson(res, 200, { status: "success", ...paged });
        return true;
    }

    if (pathname === "/api/v1/stores" && req.method === "POST") {
        const body = await readBody(req);
        const newStore = {
            uid: `store-${Date.now()}`,
            nama: body.nama || "Toko Baru",
            kode: body.kode || `STR-${state.storesList.length + 1}`,
            alamat: body.alamat || "",
            telepon: body.telepon || "",
            is_central: Boolean(body.is_central),
            is_active: body.is_active !== false,
            status: body.is_active === false ? "inactive" : "active",
        };
        state.storesList.push(newStore);
        sendJson(res, 201, { status: "success", message: "Toko berhasil ditambahkan.", data: newStore });
        return true;
    }

    const storeMatch = pathname.match(/^\/api\/v1\/stores\/([^/]+)$/);
    if (storeMatch && (req.method === "PUT" || req.method === "PATCH")) {
        const idx = state.storesList.findIndex((s) => s.uid === storeMatch[1]);
        if (idx === -1) {
            sendJson(res, 404, { status: "error", message: "Toko tidak ditemukan." });
            return true;
        }
        const body = await readBody(req);
        const updated = {
            ...state.storesList[idx],
            ...body,
            status: body.is_active === false ? "inactive" : body.is_active === true ? "active" : state.storesList[idx].status,
        };
        state.storesList[idx] = updated;
        sendJson(res, 200, { status: "success", message: "Toko berhasil diperbarui.", data: updated });
        return true;
    }

    const storeUidHeader = req.headers["x-store-uid"] || "default";
    const getStoreSettings = () =>
        state.settingsByStore[storeUidHeader] || state.settingsByStore.default;

    if (pathname === "/api/v1/settings" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: getStoreSettings() });
        return true;
    }

    if (pathname === "/api/v1/settings/app_name" && req.method === "GET") {
        const found = getStoreSettings().find((s) => s.key === "app_name");
        sendJson(res, 200, { status: "success", data: { key: "app_name", value: found?.value ?? "Miset Konveksi" } });
        return true;
    }

    if (pathname === "/api/v1/settings/app_logo_url" && req.method === "GET") {
        const found = getStoreSettings().find((s) => s.key === "app_logo_url");
        sendJson(res, 200, { status: "success", data: { key: "app_logo_url", value: found?.value ?? null } });
        return true;
    }

    const settingKeyMatch = pathname.match(/^\/api\/v1\/settings\/([^/]+)$/);
    if (settingKeyMatch && (req.method === "PUT" || req.method === "PATCH" || req.method === "POST")) {
        const key = decodeURIComponent(settingKeyMatch[1]);
        const body = await readBody(req);
        const list = getStoreSettings();
        const existing = list.find((s) => s.key === key);
        const val = body.value !== undefined ? String(body.value) : null;
        if (existing) {
            existing.value = val;
        } else {
            list.push({
                uid: `s-${Date.now()}`,
                key,
                value: val,
                label: key,
                description: "",
                group_name: "general",
                value_type: "string",
            });
        }
        sendJson(res, 200, { status: "success", data: { key, value: val } });
        return true;
    }

    if (pathname === "/api/v1/settings" && (req.method === "POST" || req.method === "PUT")) {
        const body = await readBody(req);
        const list = getStoreSettings();
        const map = new Map(list.map((s) => [s.key, s]));
        for (const [k, v] of Object.entries(body || {})) {
            const existing = map.get(k);
            if (existing) {
                existing.value = v === null || v === undefined ? null : String(v);
            } else {
                map.set(k, {
                    uid: `s-${k}`,
                    key: k,
                    value: v === null || v === undefined ? null : String(v),
                    label: k,
                    description: "",
                    group_name: "general",
                    value_type: "string",
                });
            }
        }
        state.settingsByStore[storeUidHeader] = Array.from(map.values());
        sendJson(res, 200, { status: "success", message: "Pengaturan berhasil disimpan.", data: state.settingsByStore[storeUidHeader] });
        return true;
    }

    return false;
}
