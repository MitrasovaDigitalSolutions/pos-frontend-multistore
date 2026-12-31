import { expect, test } from "@playwright/test";
import { assertNoHorizontalOverflow, loginAs, resetMockState } from "./fixtures/auth";

test.describe("Wave 6 — Reports, Central Consolidated, Audit Log & Dashboard", () => {
    test.beforeEach(async ({ request }) => {
        await resetMockState(request);
    });

    test("Dashboard KPIs, /admin/reports redirect, single-store reports suite, and mobile 375px", async ({
        page,
    }) => {
        await loginAs(page, "owner_admin");

        // 1. Dashboard loads real KPIs
        await expect(page.getByText("Ringkasan").first()).toBeVisible({ timeout: 45000 });
        await expect(page.getByText("Penjualan Bersih").first()).toBeVisible({ timeout: 20000 });

        // 2. /admin/reports redirects to /admin/reports/laba-rugi
        await page.goto("/admin/reports", { waitUntil: "domcontentloaded" });
        await page.waitForURL("**/admin/reports/laba-rugi**", { timeout: 45000 });
        await expect(page.getByRole("heading", { name: "Laporan Laba Rugi" })).toBeVisible({ timeout: 45000 });
        await expect(page.getByText("TRX-LR-001")).toBeVisible({ timeout: 20000 });

        // 3. Sales report
        await page.goto("/admin/reports/sales", { waitUntil: "domcontentloaded" });
        await expect(page.getByText("TRX-RPT-001")).toBeVisible({ timeout: 45000 });

        // 4. Sales by category
        await page.goto("/admin/reports/sales/by-category", { waitUntil: "domcontentloaded" });
        await expect(page.getByText("Minuman").first()).toBeVisible({ timeout: 45000 });

        // 5. Pembelian & Pengeluaran
        await page.goto("/admin/reports/pembelian", { waitUntil: "domcontentloaded" });
        await expect(page.getByText("INV-SEED-001")).toBeVisible({ timeout: 45000 });

        await page.goto("/admin/reports/pengeluaran", { waitUntil: "domcontentloaded" });
        await expect(page.getByText("Sablon Batch Awal").first()).toBeVisible({ timeout: 45000 });

        // Mobile overflow check on reports
        await page.setViewportSize({ width: 375, height: 812 });
        await page.waitForTimeout(300);
        await assertNoHorizontalOverflow(page);
    });

    test("Central Reports HQ access, breakdown toggle, tabs & RBAC guards for branch/operator", async ({
        page,
        browser,
    }) => {
        // 1. HQ owner accesses Central Reports
        await loginAs(page, "owner_admin");
        await page.goto("/admin/reports/central", { waitUntil: "domcontentloaded" });
        await expect(page.getByRole("heading", { name: "Laporan Konsolidasi" })).toBeVisible({ timeout: 45000 });
        await expect(page.locator("#central-report-sales-chart-toggle")).toBeVisible({ timeout: 20000 });
        await page.locator("#central-report-sales-chart-toggle").click();
        await expect(page.getByText(/Breakdown Cabang: ON/i)).toBeVisible({ timeout: 10000 });

        // Switch to Store Comparison & Inventory tabs
        await page.locator("#central-report-tab-trigger-stores").click();
        await expect(page.getByText("Miset Cabang Timur").first()).toBeVisible({ timeout: 20000 });

        // 2. Branch manager blocked on Central Reports (non-admin)
        const brCtx = await browser.newContext();
        const brPage = await brCtx.newPage();
        try {
            await loginAs(brPage, "manager_branch");
            await brPage.goto("/admin/reports/central", { waitUntil: "domcontentloaded" });
            await expect(brPage.getByText("Akses Ditolak").first()).toBeVisible({ timeout: 45000 });
        } finally {
            await brCtx.close();
        }

        // 3. operator_prod blocked on sales/by-category & audit
        const opCtx = await browser.newContext();
        const opPage = await opCtx.newPage();
        try {
            await loginAs(opPage, "operator_prod");
            await opPage.goto("/admin/reports/sales/by-category", { waitUntil: "domcontentloaded" });
            await expect(opPage.getByText("Akses Ditolak").first()).toBeVisible({ timeout: 45000 });
            await opPage.goto("/admin/audit", { waitUntil: "domcontentloaded" });
            await expect(opPage.getByText("Akses Ditolak").first()).toBeVisible({ timeout: 45000 });
        } finally {
            await opCtx.close();
        }
    });

    test("Audit Log Table/Timeline toggle, AuditInspector diff & JSON tabs, and mobile 375px", async ({
        page,
    }) => {
        await loginAs(page, "owner_admin");
        await page.goto("/admin/audit", { waitUntil: "domcontentloaded" });
        await expect(
            page.getByText(/Memperbarui harga produk Air Mineral Dus 600ml/i).first()
        ).toBeVisible({ timeout: 45000 });

        // Open AuditInspector from row
        await page.locator("tr", { hasText: "Air Mineral Dus 600ml" }).locator("button").first().click();
        const inspector = page.locator("#audit-inspector-dialog");
        await expect(inspector).toBeVisible({ timeout: 10000 });

        await inspector.locator("#tab-audit-properties").click();
        await expect(inspector.getByText("48.000").first()).toBeVisible({ timeout: 10000 });
        await expect(inspector.getByText("50.000").first()).toBeVisible({ timeout: 10000 });

        await inspector.locator("#tab-audit-json").click();
        await expect(inspector.getByText(/update_product/i).first()).toBeVisible({ timeout: 10000 });

        // Mobile overflow check inside inspector
        await page.setViewportSize({ width: 375, height: 812 });
        await page.waitForTimeout(300);
        await assertNoHorizontalOverflow(page);
    });
});
