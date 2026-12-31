import { expect, test } from "@playwright/test";
import {
    assertNoHorizontalOverflow,
    loginAs,
    mockPrinterServiceReady,
    resetMockState,
    setMockState,
} from "./fixtures/auth";

const PHARMACY_LICENSE_PATCH = {
    licenseStatus: {
        status: "active",
        can_operate: true,
        is_grace_period: false,
        business_type: "pharmacy",
        active_addons: [
            "purchasing",
            "debts",
            "expenses",
            "members",
            "stock_opname",
            "reports",
            "accounting",
            "consignment",
            "production",
            "assets",
            "multi_store",
        ],
    },
};

test.describe("Wave 7 — Pharmacy Preset, Compounding & Legacy Routes", () => {
    test.beforeEach(async ({ request }) => {
        await resetMockState(request);
    });

    test("Preset & RBAC guards + legacy production route redirects", async ({
        page,
        request,
        browser,
    }) => {
        // 1. Default retail preset redirects pharmacy admin pages away via LicenseAdminGuard
        await setMockState(request, {
            licenseStatus: { ...PHARMACY_LICENSE_PATCH.licenseStatus, business_type: "retail" },
        });
        await loginAs(page, "owner_admin");
        await page.goto("/admin/pharmacy/templates", { waitUntil: "domcontentloaded" });
        await page.waitForURL("**/admin", { timeout: 45000 });
        await expect(page.getByRole("link", { name: /Template Racikan/i })).toHaveCount(0);

        // Legacy production redirects preserve query params & [id] route
        await page.goto("/admin/inventory/production/new?copyFrom=prd-seed-1", {
            waitUntil: "domcontentloaded",
        });
        await page.waitForURL("**/admin/manufacturing/production/new?copyFrom=prd-seed-1", {
            timeout: 45000,
        });
        await page.goto("/admin/inventory/production/prd-seed-1", {
            waitUntil: "domcontentloaded",
        });
        await page.waitForURL("**/admin/manufacturing/production/prd-seed-1", {
            timeout: 45000,
        });

        // 2. Pharmacy preset + operator_prod (no view_sales/create_sales) sees Akses Ditolak
        await setMockState(request, PHARMACY_LICENSE_PATCH);
        const opCtx = await browser.newContext();
        const opPage = await opCtx.newPage();
        try {
            await loginAs(opPage, "operator_prod");
            await opPage.goto("/admin/pharmacy/templates", { waitUntil: "domcontentloaded" });
            await expect(opPage.getByText("Akses Ditolak").first()).toBeVisible({ timeout: 45000 });
            await opPage.goto("/admin/pharmacy/history", { waitUntil: "domcontentloaded" });
            await expect(opPage.getByText("Akses Ditolak").first()).toBeVisible({ timeout: 45000 });
        } finally {
            await opCtx.close();
        }
    });

    test("Master Template CRUD & Product Table Pharmacy Batch/Unit dialogs", async ({
        page,
        request,
    }) => {
        await setMockState(request, PHARMACY_LICENSE_PATCH);
        await loginAs(page, "owner_admin");

        // 1. Templates list shows seeded template
        await page.goto("/admin/pharmacy/templates", { waitUntil: "domcontentloaded" });
        await expect(page.getByText("Puyer Demam Anak")).toBeVisible({ timeout: 45000 });

        // 2. Create template
        await page.getByRole("button", { name: /Tambah Template/i }).click();
        await page.waitForURL("**/admin/pharmacy/templates/create", { timeout: 45000 });
        await page.locator('input[name="nama_racikan"]').fill("Puyer Batuk E2E");
        await page.locator('input[name="aturan_pakai"]').fill("3x1 bungkus");

        const pickerInput = page.getByPlaceholder(/Scan barcode|ketik nama obat/i).first();
        await pickerInput.fill("MED-PCT-500");
        await expect(page.getByText("Paracetamol 500mg").first()).toBeVisible({ timeout: 15000 });
        await page.getByText("Paracetamol 500mg").first().click();

        await page.getByRole("button", { name: /Simpan Template/i }).click();
        await page.waitForURL("**/admin/pharmacy/templates", { timeout: 45000 });
        await expect(page.getByText("Puyer Batuk E2E")).toBeVisible({ timeout: 20000 });

        // 3. Delete created template via ConfirmDialog
        const row = page.locator("tr", { hasText: "Puyer Batuk E2E" });
        await row.locator('button[data-action="delete"]').click();
        await page.getByRole("button", { name: "Hapus Template" }).click();
        await expect(page.getByText("Puyer Batuk E2E")).toHaveCount(0, { timeout: 15000 });
    });

    test("Compounding -> Hold/Recall preserves racikan -> Cash Checkout -> Receipt -> History", async ({
        page,
        request,
    }) => {
        await setMockState(request, {
            ...PHARMACY_LICENSE_PATCH,
            activeDrawerSessionUid: "drawer-ph-1",
            cashDrawerSessions: [
                {
                    uid: "drawer-ph-1",
                    user_uid: "u-owner",
                    status: "open",
                    opening_balance: 100000,
                    expected_cash: 100000,
                    cash_sales_total: 0,
                    cash_in_total: 0,
                    cash_out_total: 0,
                    cash_refunds_total: 0,
                    opened_at: new Date().toISOString(),
                    user: { uid: "u-owner", name: "Miset Owner" },
                    transactions: [],
                    movements: [],
                },
            ],
        });
        await mockPrinterServiceReady(page);
        await loginAs(page, "owner_admin");

        // Open compounding editor pre-loaded from template
        await page.goto("/checkout/compounding/create?templateId=tmpl-puyer-1", {
            waitUntil: "domcontentloaded",
        });
        await expect(page.locator('input[name="nama_racikan"]')).toHaveValue("Puyer Demam Anak", {
            timeout: 45000,
        });

        // Unlock & change jumlah_kemasan from 10 to 20 -> dose per kemasan MUST halve to 0.25 tab!
        await page.getByRole("button", { name: /Kustomisasi Formula/i }).first().click();
        await page.getByRole("button", { name: "20", exact: true }).click();
        await expect(page.getByText(/0\.25\s*tab/i).first()).toBeVisible({ timeout: 10000 });

        // Add to cart -> redirects to /checkout
        await page.getByRole("button", { name: /Masukkan ke Keranjang/i }).click();
        await page.waitForURL("**/checkout", { timeout: 45000 });
        await expect(page.getByText("Puyer Demam Anak").first()).toBeVisible({ timeout: 20000 });

        // Wait for "Laci Kasir — Shift Aktif" modal (auto-opens after /v1/cash-drawer/current resolves) and close it
        const shiftDialog = page.locator('[role="dialog"]', { hasText: "Laci Kasir — Shift Aktif" });
        const shiftOpened = await shiftDialog
            .waitFor({ state: "visible", timeout: 15000 })
            .then(() => true)
            .catch(() => false);
        if (shiftOpened) {
            await shiftDialog.getByRole("button", { name: /Tutup/i }).first().click();
            await expect(shiftDialog).toBeHidden({ timeout: 5000 });
        }

        // Hold & Recall MUST preserve compounded item!
        await page.keyboard.press("F5");
        await expect(page.getByText("Puyer Demam Anak")).toHaveCount(0, { timeout: 10000 });
        await page.keyboard.press("F6");
        const holdDialog = page.locator('[role="dialog"]', { hasText: "Daftar Transaksi Hold" });
        await expect(holdDialog).toBeVisible({ timeout: 10000 });
        await holdDialog.locator("#btn-recall-first").click();
        await expect(page.getByText("Puyer Demam Anak").first()).toBeVisible({ timeout: 10000 });

        // Pay cash
        await page.keyboard.press("F1");
        const payDialog = page.getByRole("dialog").last();
        await expect(payDialog).toBeVisible({ timeout: 10000 });
        await payDialog.getByRole("button", { name: /Uang Pas/i }).click();
        await payDialog.getByRole("button", { name: /SELESAI & CETAK/i }).click();

        // Receipt dialog shows [RACIKAN]
        const receiptDialog = page.locator('[role="dialog"]', { hasText: "Pembayaran Sukses!" });
        await expect(receiptDialog).toBeVisible({ timeout: 20000 });
        await expect(receiptDialog.getByText(/\[RACIKAN\]\s*Puyer Demam Anak/i)).toBeVisible();

        // History page shows new prescription
        await page.goto("/admin/pharmacy/history", { waitUntil: "domcontentloaded" });
        await expect(page.getByText("Puyer Demam Anak").first()).toBeVisible({ timeout: 45000 });
    });

    test("Mobile 375px responsiveness across Pharmacy pages", async ({ page, request }) => {
        await setMockState(request, PHARMACY_LICENSE_PATCH);
        await loginAs(page, "owner_admin");
        await page.setViewportSize({ width: 375, height: 812 });

        for (const route of [
            "/admin/pharmacy/templates",
            "/admin/pharmacy/history",
            "/checkout/compounding/create",
        ]) {
            await page.goto(route, { waitUntil: "domcontentloaded" });
            await page.waitForTimeout(800);
            await assertNoHorizontalOverflow(page);
        }
    });
});
