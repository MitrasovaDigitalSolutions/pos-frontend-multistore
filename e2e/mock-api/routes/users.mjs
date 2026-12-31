import { paginate, readBody, sendJson } from "../helpers.mjs";
import { state } from "../state.mjs";

const ROLES_LIST = [
    { name: "admin", label: "Administrator" },
    { name: "manajer_toko", label: "Manajer Toko" },
    { name: "supervisor", label: "Supervisor" },
    { name: "kasir", label: "Kasir" },
];

const PERMISSIONS_LIST = [
    "manage_users",
    "view_users",
    "manage_products",
    "view_products",
    "create_sales",
    "view_sales",
    "view_reports",
    "manage_settings",
    "manage_stores",
    "view_inventory",
    "manage_inventory",
    "view_purchase",
    "manage_purchase",
];

export async function handleUsersAndCommonRoutes(req, res, pathname, reqUrl) {
    if (pathname === "/api/v1/users" && req.method === "GET") {
        const search = (reqUrl.searchParams.get("search") || "").toLowerCase();
        const status = reqUrl.searchParams.get("status");
        const filtered = state.usersList.filter((u) => {
            if (search && !u.name.toLowerCase().includes(search) && !u.username.toLowerCase().includes(search)) {
                return false;
            }
            if (status && status !== "all" && u.status !== status) {
                return false;
            }
            return true;
        });
        const paged = paginate(filtered, reqUrl.searchParams);
        sendJson(res, 200, { status: "success", ...paged });
        return true;
    }

    if (pathname === "/api/v1/users" && req.method === "POST") {
        const body = await readBody(req);
        const newUser = {
            uid: `user-${Date.now()}`,
            name: body.name || "User Baru",
            username: body.username || `user_${Date.now()}`,
            email: body.email || `${body.username || "user"}@miset.test`,
            roles: Array.isArray(body.roles) ? body.roles : ["kasir"],
            permissions: [],
            status: body.status || "active",
            stores: [],
        };
        state.usersList.push(newUser);
        sendJson(res, 201, { status: "success", message: "User berhasil ditambahkan.", data: newUser });
        return true;
    }

    const userMatch = pathname.match(/^\/api\/v1\/users\/([^/]+)$/);
    if (userMatch && (req.method === "PUT" || req.method === "PATCH")) {
        const idx = state.usersList.findIndex((u) => u.uid === userMatch[1]);
        if (idx === -1) {
            sendJson(res, 404, { status: "error", message: "User tidak ditemukan." });
            return true;
        }
        const body = await readBody(req);
        state.usersList[idx] = { ...state.usersList[idx], ...body };
        sendJson(res, 200, { status: "success", message: "User berhasil diperbarui.", data: state.usersList[idx] });
        return true;
    }

    if (userMatch && req.method === "DELETE") {
        const idx = state.usersList.findIndex((u) => u.uid === userMatch[1]);
        if (idx !== -1) {
            state.usersList[idx].status = "inactive";
        }
        sendJson(res, 200, { status: "success", message: "User berhasil dinonaktifkan." });
        return true;
    }

    if (pathname === "/api/v1/roles" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: ROLES_LIST });
        return true;
    }

    if (pathname === "/api/v1/permissions" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: PERMISSIONS_LIST });
        return true;
    }

    if (pathname === "/api/v1/cash-drawer-sessions/active" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: null });
        return true;
    }

    if (pathname === "/api/v1/products" && req.method === "GET") {
        const paged = paginate(state.products, reqUrl.searchParams);
        sendJson(res, 200, { status: "success", ...paged });
        return true;
    }

    if (pathname === "/api/v1/reports/summary" && req.method === "GET") {
        sendJson(res, 200, {
            status: "success",
            data: {
                total_sales: 0,
                total_transactions: 0,
                total_profit: 0,
                total_expenses: 0,
                low_stock_count: 0,
            },
        });
        return true;
    }

    return false;
}
