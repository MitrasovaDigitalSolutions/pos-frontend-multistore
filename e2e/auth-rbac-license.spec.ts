import { expect, test } from "@playwright/test";
import {
    assertNoHorizontalOverflow,
    loginAs,
    resetMockState,
    setMockState,
    submitLogin,
} from "./fixtures/auth";

test.describe("Wave 1 — Auth, RBAC, License Gating, Multi-Store & Branch Policy", () => {
    test.beforeAll(async ({ request }) => {
        try {
            await request.get("http://localhost:3100/login", { timeout: 30000 });
        } catch {
            // ignore warmup timeout
        }
        try {
            await request.get("http://localhost:3100/api/proxy/v1/license/status", {
                timeout: 30000,
            });
        } catch {
            // ignore warmup timeout
        }
    });

    test.beforeEach(async ({ request }) => {
        await resetMockState(request);
    });

    test("kredensial salah ditolak, kasir diarahkan ke /checkout, dan /admin diblok ke /unauthorized", async ({
        page,
    }) => {
        // 1. Invalid credentials
        await submitLogin(page, "owner_admin", "wrongpass");
        await expect(
            page.getByText(/Username atau password salah/i).first()
        ).toBeVisible({ timeout: 20000 });
        await expect(page).toHaveURL(/\/login/);

        // 2. Kasir redirects to /checkout
        await loginAs(page, "kasir_user", { waitForUrl: "**/checkout**" });
        await expect(page).toHaveURL(/\/checkout/);

        // 3. Kasir visiting /admin is redirected to /unauthorized
        await page.goto("/admin", { waitUntil: "commit" });
        await page.waitForURL("**/unauthorized**", { timeout: 60000, waitUntil: "commit" });
        await expect(page.getByText(/Akses Ditolak/i).first()).toBeVisible();
    });

    test("user tanpa toko (0 store) ditolak & sesi dibersihkan tanpa masuk ke /admin", async ({
        page,
    }) => {
        await submitLogin(page, "nostore_user");
        await expect(
            page.getByText(/tidak memiliki akses ke toko manapun/i).first()
        ).toBeVisible({ timeout: 20000 });

        // Ensure cookie is cleared so user stays on /login and cannot jump into /admin
        await page.waitForTimeout(1500);
        await expect(page).toHaveURL(/\/login/);

        await page.goto("/admin", { waitUntil: "commit" });
        await page.waitForURL("**/login**", { timeout: 60000, waitUntil: "commit" });
    });

    test("multi-store login dialog, StoreSwitcher, storeScope flip, dan header X-Store-UID", async ({
        page,
    }) => {
        await submitLogin(page, "multi_admin");

        // LoginStoreDialog appears for multi-store user
        await expect(page.getByText("Kerja Di Mana Hari Ini?")).toBeVisible({ timeout: 30000 });
        await page.getByRole("button", { name: /Miset Konveksi/i }).click();
        await page.getByText("Miset Cabang Timur", { exact: true }).first().click();
        await page.getByRole("button", { name: /Konfirmasi & Lanjutkan/i }).click();

        await page.waitForURL("**/admin**", { timeout: 90000, waitUntil: "commit" });

        // Branch store scope in sidebar
        await expect(page.getByRole("link", { name: "Setoran ke Pusat" })).toBeVisible();
        await expect(page.getByRole("link", { name: "Verifikasi Setoran" })).toHaveCount(0);

        // Capture outgoing X-Store-UID when switching to HQ store via StoreSwitcher
        let seenHqHeader = false;
        page.on("request", (req) => {
            if (req.url().includes("/api/proxy/v1/")) {
                const storeHeader = req.headers()["x-store-uid"];
                if (storeHeader === "store-1") {
                    seenHqHeader = true;
                }
            }
        });

        await page.locator("header").getByRole("button", { name: /Miset Cabang Timur/i }).click();
        await page.getByText("Miset Konveksi", { exact: true }).first().click();

        // Wait for HQ storeScope flip in sidebar
        await expect(page.getByRole("link", { name: "Verifikasi Setoran" })).toBeVisible({
            timeout: 30000,
        });
        await expect(page.getByRole("link", { name: "Setoran ke Pusat" })).toHaveCount(0);

        await expect.poll(() => seenHqHeader, { timeout: 15000 }).toBe(true);
    });

    test("license gate memblok login expired, redirect /admin -> /licenses, dan grace period menampilkan banner", async ({
        page,
        request,
    }) => {
        // 1. Expired license blocks login with LicenseGateDialog
        await setMockState(request, {
            licenseStatus: {
                status: "expired",
                can_operate: false,
                is_grace_period: false,
                grace_days_remaining: 0,
            },
        });

        await submitLogin(page, "owner_admin");
        await expect(page.getByText("Masa Langganan Telah Berakhir")).toBeVisible({
            timeout: 30000,
        });

        // Navigate to /licenses from dialog CTA
        await page.getByRole("button", { name: /Kelola Langganan/i }).click();
        await page.waitForURL("**/licenses**", { timeout: 60000, waitUntil: "commit" });

        // Direct visit to /admin while expired redirects back to /licenses
        await page.goto("/admin", { waitUntil: "commit" });
        await page.waitForURL("**/licenses**", { timeout: 60000, waitUntil: "commit" });

        // 2. Grace period allows /admin with rose banner
        await setMockState(request, {
            licenseStatus: {
                status: "grace_period",
                can_operate: true,
                is_grace_period: true,
                grace_days_remaining: 5,
            },
        });

        await page.goto("/admin", { waitUntil: "networkidle" });
        await expect(page).toHaveURL(/\/admin$/);
        await expect(page.getByText(/Masa tenggang langganan aktif/i)).toBeVisible({
            timeout: 20000,
        });
    });

    test("business preset & add-on gating melindungi route secara sinkron dengan sidebar", async ({
        page,
        request,
    }) => {
        // 1. Pharmacy preset
        await setMockState(request, {
            licenseStatus: {
                status: "active",
                can_operate: true,
                is_grace_period: false,
                business_type: "pharmacy",
                active_addons: ["reports", "members", "purchasing"],
            },
        });

        await loginAs(page, "owner_admin");
        await expect(page.getByText("Apotek & Farmasi")).toBeVisible();
        await expect(page.getByText("Konsinyasi")).toHaveCount(0);
        await expect(page.getByText("Manufaktur")).toHaveCount(0);

        await page.goto("/admin/consignment", { waitUntil: "commit" });
        await page.waitForURL("**/admin", { timeout: 60000, waitUntil: "commit" });

        // 2. Retail preset WITH production addon, WITHOUT accounting addon
        await setMockState(request, {
            licenseStatus: {
                status: "active",
                can_operate: true,
                is_grace_period: false,
                business_type: "retail",
                active_addons: ["production", "reports"],
            },
        });

        await page.goto("/admin", { waitUntil: "networkidle" });
        await expect(page.getByText("Manufaktur")).toBeVisible();
        await expect(page.getByText("Akuntansi")).toHaveCount(0);

        // Retail + production addon must be ALLOWED on /admin/manufacturing/production
        await page.goto("/admin/manufacturing/production", { waitUntil: "networkidle" });
        await expect(page).toHaveURL(/\/admin\/manufacturing\/production/);

        // Retail must be BLOCKED on /admin/pharmacy/templates
        await page.goto("/admin/pharmacy/templates", { waitUntil: "commit" });
        await page.waitForURL("**/admin", { timeout: 60000, waitUntil: "commit" });

        // Missing accounting addon must be BLOCKED on /admin/accounting/coa
        await page.goto("/admin/accounting/coa", { waitUntil: "commit" });
        await page.waitForURL("**/admin", { timeout: 60000, waitUntil: "commit" });
    });

    test("policy manajer cabang, halaman backoffice admin, dan responsivitas mobile 375px", async ({
        page,
    }) => {
        // 1. Branch manager with default branch_can_* = false
        await loginAs(page, "manager_branch");
        await expect(page.getByText("Pembelian")).toHaveCount(0);
        await expect(page.getByText("Stok Opname")).toHaveCount(0);

        await page.goto("/admin/stores", { waitUntil: "networkidle" });
        await expect(page.getByText(/Halaman Kelola Toko hanya dapat diakses/i)).toBeVisible();

        // Logout & sign in as owner_admin
        await page.goto("/api/auth/signout");
        await page.locator('button[type="submit"]').click();
        await page.waitForURL("**/login**", { timeout: 60000, waitUntil: "commit" });

        await loginAs(page, "owner_admin");

        // Verify /admin/stores
        await page.goto("/admin/stores", { waitUntil: "networkidle" });
        await expect(page.getByText("Miset Konveksi").first()).toBeVisible();

        // Verify /admin/users
        await page.goto("/admin/users", { waitUntil: "networkidle" });
        await expect(page.getByText("Miset Owner").first()).toBeVisible();

        // Verify /admin/settings
        await page.goto("/admin/settings", { waitUntil: "networkidle" });
        await expect(page.getByRole("button", { name: /Kebijakan Cabang/i })).toBeVisible();

        // Mobile 375px overflow checks
        await page.setViewportSize({ width: 375, height: 812 });
        for (const route of [
            "/admin/stores",
            "/admin/users",
            "/admin/settings",
            "/licenses",
        ]) {
            await page.goto(route, { waitUntil: "networkidle" });
            await assertNoHorizontalOverflow(page);
        }

        // Check /login mobile overflow in separate unauthenticated check via fresh context
        const mobileContext = await page.context().browser()!.newContext({
            viewport: { width: 375, height: 812 },
        });
        const loginPage = await mobileContext.newPage();
        await loginPage.goto("/login", { waitUntil: "networkidle" });
        await assertNoHorizontalOverflow(loginPage);
        await mobileContext.close();
    });
});
