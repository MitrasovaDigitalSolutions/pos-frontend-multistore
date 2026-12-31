import http from "node:http";
import { readBody, sendJson } from "./helpers.mjs";
import { resetState, setState } from "./state.mjs";
import { handleAuthLicenseRoutes } from "./routes/auth-license.mjs";
import { handleStoresSettingsRoutes } from "./routes/stores-settings.mjs";
import { handleUsersAndCommonRoutes } from "./routes/users.mjs";
import { handleMasterCatalogRoutes } from "./routes/master-catalog.mjs";
import { handleCheckoutDrawerRoutes } from "./routes/checkout-drawer.mjs";
import { handleProductionPricingRoutes } from "./routes/production-pricing.mjs";
import { handlePurchasingRoutes } from "./routes/purchasing.mjs";
import { handleInventoryTransferRoutes } from "./routes/inventory-transfer.mjs";
import { handleCashExpensesDebtsRoutes } from "./routes/cash-expenses-debts.mjs";
import { handleConsignmentRemittanceRoutes } from "./routes/consignment-remittance.mjs";
import { handleAccountingAssetsRoutes } from "./routes/accounting-assets.mjs";
import { handleReportsAuditRoutes } from "./routes/reports-audit.mjs";
import { handlePharmacyRoutes } from "./routes/pharmacy.mjs";

const PORT = 18085;

const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
    const pathname = reqUrl.pathname;

    if (pathname === "/health") {
        return sendJson(res, 200, { ok: true });
    }

    if (pathname === "/__reset" && req.method === "POST") {
        resetState();
        return sendJson(res, 200, { reset: true });
    }

    if (pathname === "/__set-state" && req.method === "POST") {
        const body = await readBody(req);
        setState(body);
        return sendJson(res, 200, { ok: true });
    }

    if (await handleAuthLicenseRoutes(req, res, pathname)) return;
    if (await handleStoresSettingsRoutes(req, res, pathname, reqUrl)) return;
    if (await handlePharmacyRoutes(req, res, pathname, reqUrl)) return;
    if (await handleMasterCatalogRoutes(req, res, pathname, reqUrl)) return;
    if (await handleAccountingAssetsRoutes(req, res, pathname, reqUrl)) return;
    if (await handleReportsAuditRoutes(req, res, pathname, reqUrl)) return;
    if (await handleUsersAndCommonRoutes(req, res, pathname, reqUrl)) return;
    if (await handleCheckoutDrawerRoutes(req, res, pathname, reqUrl)) return;
    if (await handleCashExpensesDebtsRoutes(req, res, pathname, reqUrl)) return;
    if (await handleConsignmentRemittanceRoutes(req, res, pathname, reqUrl)) return;
    if (await handleProductionPricingRoutes(req, res, pathname, reqUrl)) return;
    if (await handlePurchasingRoutes(req, res, pathname, reqUrl)) return;
    if (await handleInventoryTransferRoutes(req, res, pathname, reqUrl)) return;

    return sendJson(res, 200, { status: "success", data: [] });
});

server.listen(PORT, "127.0.0.1", () => {
    console.log(`Mock BE API listening on http://127.0.0.1:${PORT}`);
});

function shutdown() {
    server.close(() => {
        process.exit(0);
    });
    process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
