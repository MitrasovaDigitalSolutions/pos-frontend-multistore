import { readBody, sendJson } from "../helpers.mjs";
import { USERS, getAuthUser, state } from "../state.mjs";

export async function handleAuthLicenseRoutes(req, res, pathname) {
    if (pathname === "/api/v1/auth/login" && req.method === "POST") {
        const body = await readBody(req);
        if (body.password === "wrongpass" || body.username === "invalid_user") {
            sendJson(res, 401, { status: "error", message: "Username atau password salah." });
            return true;
        }
        const user = USERS[body.username];
        if (!user) {
            sendJson(res, 401, { status: "error", message: "Username atau password salah." });
            return true;
        }
        sendJson(res, 200, {
            status: "success",
            data: {
                access_token: `token-${user.username}`,
                user,
            },
        });
        return true;
    }

    if (pathname === "/api/v1/auth/logout" && req.method === "POST") {
        sendJson(res, 200, { status: "success", message: "Logout berhasil." });
        return true;
    }

    if (pathname === "/api/v1/auth/me" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: { user: getAuthUser(req) } });
        return true;
    }

    if (pathname === "/api/v1/license/sync" && req.method === "POST") {
        if (state.licenseNetworkFail) {
            sendJson(res, 503, { status: "error", message: "Server lisensi sedang tidak tersedia." });
            return true;
        }
        sendJson(res, 200, { status: "success", data: state.licenseStatus });
        return true;
    }

    if (pathname === "/api/v1/license/status" && req.method === "GET") {
        if (state.licenseNetworkFail) {
            sendJson(res, 503, { status: "error", message: "Server lisensi sedang tidak tersedia." });
            return true;
        }
        sendJson(res, 200, { status: "success", data: state.licenseStatus });
        return true;
    }

    if (pathname === "/api/v1/license/catalog" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: { products: [], server_packages: [] } });
        return true;
    }

    if (pathname === "/api/v1/license/invoices" && req.method === "GET") {
        sendJson(res, 200, { status: "success", data: [] });
        return true;
    }

    if (pathname === "/api/v1/license/activate" && req.method === "POST") {
        const body = await readBody(req);
        const key = String(body.license_key || "").trim();
        if (key.length < 6) {
            sendJson(res, 422, { status: "error", message: "License key minimal 6 karakter." });
            return true;
        }
        state.licenseStatus = {
            ...state.licenseStatus,
            status: "active",
            can_operate: true,
            is_grace_period: false,
            last_synced_at: new Date().toISOString(),
        };
        sendJson(res, 200, { status: "success", data: state.licenseStatus });
        return true;
    }

    return false;
}
