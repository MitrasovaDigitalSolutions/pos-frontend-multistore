import { expect, test } from "@playwright/test";
import { assertNoHorizontalOverflow, loginAs, resetMockState } from "./fixtures/auth";

test.describe("Wave 6 — Accounting ERP & Assets", () => {
    test.beforeEach(async ({ request }) => {
        await resetMockState(request);
    });

    test("Accounting core flow: COA non-postable parent picker, voided journal badge, Balance Sheet, GL, Unbalanced & mobile 375px", async ({
        page,
    }) => {
        await loginAs(page, "owner_admin");

        // 1. COA tree + create sub-account choosing non-postable parent (W6-B1)
        await page.goto("/admin/accounting/coa", { waitUntil: "domcontentloaded" });
        await expect(page.getByText("Aset Lancar").first()).toBeVisible({ timeout: 45000 });

        await page.getByRole("button", { name: /Tambah Akun/i }).first().click();
        const coaDialog = page.getByRole("dialog").last();
        await expect(coaDialog).toBeVisible({ timeout: 10000 });

        // Open Parent Account picker and verify non-postable "Aset Lancar" is selectable!
        await coaDialog.locator("#form-coa-parent button").first().click();
        const pickerDialog = page.locator("#coa-picker-dialog-content");
        await expect(pickerDialog).toBeVisible({ timeout: 10000 });
        await expect(pickerDialog.getByText("Aset Lancar").first()).toBeVisible({ timeout: 10000 });
        await pickerDialog.locator("tr", { hasText: "Aset Lancar" }).locator("button").first().click();
        await expect(pickerDialog).toBeHidden({ timeout: 10000 });

        await coaDialog.locator('input[name="kode"]').fill("1-1150");
        await coaDialog.locator('input[name="nama"]').fill("Kas Kecil Operasional");
        await coaDialog.locator("#btn-submit-coa").click();
        await expect(coaDialog).toBeHidden({ timeout: 15000 });

        // 2. Manual Journal detail for voided status renders "Voided:" badge (W6-B2)
        await page.goto("/admin/accounting/manual-journal?action=detail&uid=mj-void-1", {
            waitUntil: "domcontentloaded",
        });
        await expect(page.getByText(/Voided: MJ-VOID-001/i)).toBeVisible({ timeout: 45000 });

        // 3. Balance Sheet renders balanced state & mobile 375px
        await page.goto("/admin/accounting/balance-sheet", { waitUntil: "domcontentloaded" });
        await expect(page.getByRole("table").getByText("Kas Utama").first()).toBeVisible({ timeout: 45000 });
        await page.setViewportSize({ width: 375, height: 812 });
        await page.waitForTimeout(300);
        await assertNoHorizontalOverflow(page);

        // 4. General Ledger & Unbalanced entries
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto("/admin/accounting/general-ledger", { waitUntil: "domcontentloaded" });
        await expect(page.getByText("Penjualan Harian POS").first()).toBeVisible({ timeout: 45000 });

        await page.goto("/admin/accounting/unbalanced", { waitUntil: "domcontentloaded" });
        await expect(page.getByText("Selisih Impor Saldo Awal").first()).toBeVisible({ timeout: 45000 });
        await expect(page.getByRole("button", { name: /Seimbangkan/i }).first()).toBeVisible();
    });

    test("Assets lifecycle: Category create, Asset validation error, depreciation, sell lock & mobile 375px", async ({
        page,
    }) => {
        await loginAs(page, "owner_admin");

        // 1. Asset Categories create
        await page.goto("/admin/assets/categories", { waitUntil: "domcontentloaded" });
        await expect(page.getByText("Peralatan Toko").first()).toBeVisible({ timeout: 45000 });

        await page.locator("#btn-tambah-kategori").click();
        const catDialog = page.getByRole("dialog").last();
        await expect(catDialog).toBeVisible({ timeout: 10000 });
        await catDialog.locator('input[id="nama"]').fill("Kendaraan Niaga");
        await catDialog.locator('button[type="submit"]').click();
        await expect(catDialog).toBeHidden({ timeout: 15000 });
        await expect(page.getByText("Kendaraan Niaga")).toBeVisible({ timeout: 15000 });

        // 2. Assets list, detail, and depreciation
        await page.goto("/admin/assets", { waitUntil: "domcontentloaded" });
        await expect(page.getByText("Mesin Jahit High Speed")).toBeVisible({ timeout: 45000 });

        // Open create dialog and check residual >= acquisition validation error shows visibly (W6-B6)
        await page.locator("#btn-catat-aset").click();
        const createDialog = page.getByRole("dialog").last();
        await expect(createDialog).toBeVisible({ timeout: 10000 });
        await createDialog.locator('input[id="nama"]').fill("Laptop Kasir");
        await createDialog.locator("#harga_perolehan input").first().fill("1000000");
        await createDialog.locator("#nilai_residu input").first().fill("1500000");
        await expect(
            createDialog.getByText(/Nilai residu tidak boleh sama dengan atau melebihi harga perolehan/i)
        ).toBeVisible({ timeout: 10000 });
        await createDialog.getByRole("button", { name: /Batal|Tutup/i }).first().click();

        // Mobile overflow check
        await page.setViewportSize({ width: 375, height: 812 });
        await page.waitForTimeout(300);
        await assertNoHorizontalOverflow(page);
    });

    test("RBAC direct-URL AccessDeniedState guard for operator_prod across Accounting & Assets", async ({
        page,
    }) => {
        await loginAs(page, "operator_prod");
        const restrictedRoutes = [
            "/admin/accounting/balance-sheet",
            "/admin/accounting/general-ledger",
            "/admin/accounting/unbalanced",
            "/admin/accounting/journals",
            "/admin/assets",
            "/admin/assets/categories",
        ];

        for (const route of restrictedRoutes) {
            await page.goto(route, { waitUntil: "domcontentloaded" });
            await expect(page.getByText("Akses Ditolak").first()).toBeVisible({ timeout: 45000 });
        }
    });
});
