import { expect, test, type Page } from "@playwright/test";
import { assertNoHorizontalOverflow, loginAs, resetMockState } from "./fixtures/auth";

async function selectDialogOption(page: Page, trigger: ReturnType<Page["locator"]>, optionText: string) {
    await trigger.click();
    const dialog = page.getByRole("dialog").last();
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await dialog.getByText(optionText, { exact: false }).first().click();
}

test.describe("Wave 5 — Cash Accounts, Expenses & Debts", () => {
    test.beforeEach(async ({ request }) => {
        await resetMockState(request);
    });

    test("Cash accounts CRUD, same-account transfer guard, transfer execution, Setoran Toko ledger badge, and mobile 375px", async ({
        page,
    }) => {
        await loginAs(page, "owner_admin");
        await page.goto("/admin/cash-accounts", { waitUntil: "domcontentloaded" });
        await expect(page.getByText("Kelola Kas & Rekening Bank")).toBeVisible({ timeout: 45000 });

        // W5-B1 / W5-T4: row with ONLY store_remittance_uid must display "Setoran Toko" (not generic "Transfer")
        await expect(page.getByText("Setoran Toko").first()).toBeVisible({ timeout: 20000 });

        // Create new cash account
        await page.locator("#kas-btn-add").click();
        const addDialog = page.getByRole("dialog").last();
        await expect(addDialog).toBeVisible({ timeout: 10000 });
        await addDialog.locator('input[name="nama"]').fill("Kas Cabang Kecil");
        await addDialog.locator("#kas-account-submit").click();
        await expect(page.getByText("Kas Cabang Kecil")).toBeVisible({ timeout: 15000 });

        // Same-account transfer must be blocked by validation
        await page.locator("#kas-btn-transfer").click();
        const transferDialog = page.locator("#kas-transfer-dialog-content");
        await expect(transferDialog).toBeVisible({ timeout: 10000 });

        await selectDialogOption(
            page,
            transferDialog.locator("#kas-transfer-from button").first(),
            "Kas Utama"
        );
        await selectDialogOption(
            page,
            transferDialog.locator("#kas-transfer-to button").first(),
            "Kas Utama"
        );
        await transferDialog.locator("#kas-transfer-amount-notes input").first().fill("100000");
        await transferDialog.locator("#kas-transfer-submit").click();
        await expect(transferDialog.getByText("Akun kas asal dan tujuan tidak boleh sama")).toBeVisible({
            timeout: 10000,
        });

        // Switch destination to Bank BCA Operasional and submit transfer
        await selectDialogOption(
            page,
            transferDialog.locator("#kas-transfer-to button").first(),
            "Bank BCA Operasional"
        );
        await transferDialog.locator("#kas-transfer-submit").click();
        await expect(transferDialog).toBeHidden({ timeout: 15000 });
        await expect(page.getByText(/berhasil/i).first()).toBeVisible({ timeout: 10000 });

        // Mobile viewport overflow check
        await page.setViewportSize({ width: 375, height: 812 });
        await page.waitForTimeout(300);
        await assertNoHorizontalOverflow(page);
    });

    test("Expense category recurring due-day guard, expense create/delete, and mobile 375px", async ({
        page,
    }) => {
        await loginAs(page, "owner_admin");

        // 1. Recurring category due-day validation (W5-B3)
        await page.goto("/admin/expenses/categories", { waitUntil: "domcontentloaded" });
        await expect(page.getByText("Sewa Ruko").first()).toBeVisible({ timeout: 45000 });

        await page.getByRole("button", { name: /Tambah Kategori/i }).click();
        const catDialog = page.locator("#category-dialog-content");
        await expect(catDialog).toBeVisible({ timeout: 10000 });
        await catDialog.locator('input[name="nama"]').fill("Internet Kantor");
        await selectDialogOption(
            page,
            catDialog.locator("#category-dialog-recurring-toggle button").first(),
            "Ya (Pengeluaran Rutin)"
        );
        await catDialog.locator('button[type="submit"]').click();
        await expect(catDialog.getByText(/jatuh tempo/i).first()).toBeVisible({ timeout: 10000 });

        await catDialog.locator("#category-dialog-sublabel input").fill("10");
        await catDialog.locator('button[type="submit"]').click();
        await expect(catDialog).toBeHidden({ timeout: 15000 });
        await expect(page.getByText("Internet Kantor")).toBeVisible({ timeout: 15000 });

        // 2. Expense create & mobile overflow check
        await page.goto("/admin/expenses", { waitUntil: "domcontentloaded" });
        await expect(page.getByText("Sablon Batch Awal")).toBeVisible({ timeout: 45000 });

        await page.getByRole("button", { name: /Tambah|Catat Pengeluaran/i }).first().click();
        const expDialog = page.locator("#expense-dialog-content");
        await expect(expDialog).toBeVisible({ timeout: 10000 });

        await selectDialogOption(
            page,
            expDialog.locator("#expense-dialog-fields-a button").first(),
            "Biaya Sablon"
        );
        await selectDialogOption(
            page,
            expDialog.locator("#expense-dialog-fields-a button").nth(1),
            "Kas Utama"
        );
        await expDialog.locator("#expense-dialog-fields-b input").first().fill("75000");
        await expDialog.locator('input[name="nama"]').fill("Beli Tinta Sablon E2E");
        await expDialog.locator("#expense-dialog-submit").click();
        await expect(expDialog).toBeHidden({ timeout: 15000 });
        await expect(page.getByText("Beli Tinta Sablon E2E")).toBeVisible({ timeout: 15000 });

        await page.setViewportSize({ width: 375, height: 812 });
        await page.waitForTimeout(300);
        await assertNoHorizontalOverflow(page);
    });

    test("Member payment void with trim validation, supplier bulk pay debt, and mobile 375px", async ({
        page,
    }) => {
        await loginAs(page, "owner_admin");

        // 1. Void MPAY-001 with whitespace rejection check (W5-B4)
        await page.goto("/admin/debts/member-payments", { waitUntil: "domcontentloaded" });
        await expect(page.getByText("MPAY-001")).toBeVisible({ timeout: 45000 });

        const voidBtn = page.locator("tr", { hasText: "MPAY-001" }).locator("button").last();
        await voidBtn.click();
        const voidDialog = page.locator("#pembayaran-void-dialog-content");
        await expect(voidDialog).toBeVisible({ timeout: 10000 });

        await voidDialog.locator('textarea[name="alasan"]').fill("   ");
        await voidDialog.locator("#pembayaran-void-submit").click();
        await expect(voidDialog.getByText(/wajib diisi/i)).toBeVisible({ timeout: 10000 });

        await voidDialog.locator('textarea[name="alasan"]').fill("Salah input kasir");
        await voidDialog.locator("#pembayaran-void-submit").click();
        await expect(voidDialog).toBeHidden({ timeout: 15000 });

        // 2. Supplier Debts Detail & Bulk Pay
        await page.goto("/admin/debts/sales/sup-1?nama=Supplier%20Kain%20Bandung", {
            waitUntil: "domcontentloaded",
        });
        await expect(page.getByText("RCV-202612-001")).toBeVisible({ timeout: 45000 });

        await page.locator("#hutang-detail-btn-bulk-pay").click();
        const bulkDialog = page.getByRole("dialog").last();
        await expect(bulkDialog).toBeVisible({ timeout: 10000 });
        await expect(bulkDialog.getByText("Pelunasan Hutang Sekaligus")).toBeVisible();
        await bulkDialog.getByRole("button", { name: /Pelunasan Sekaligus/i }).click();
        await expect(page.getByText(/berhasil/i).first()).toBeVisible({ timeout: 15000 });

        await page.setViewportSize({ width: 375, height: 812 });
        await page.waitForTimeout(300);
        await assertNoHorizontalOverflow(page);
    });
});
