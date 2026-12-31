import { expect, test, type Page } from "@playwright/test";
import {
    assertNoHorizontalOverflow,
    loginAs,
    resetMockState,
    setMockState,
} from "./fixtures/auth";

async function selectCommandOption(page: Page, container: string, optionText: string) {
    const trigger = page.locator(container).locator("button").first();
    await expect(trigger).toBeVisible({ timeout: 20000 });
    await trigger.click();
    const dialog = page.getByRole("dialog").last();
    await expect(dialog).toBeVisible({ timeout: 15000 });
    const option = dialog.getByText(optionText, { exact: false }).first();
    await expect(option).toBeVisible({ timeout: 15000 });
    await option.click();
}

test.describe("Wave 4 — Purchasing End-to-End Flows", () => {
    test.beforeEach(async ({ request }) => {
        await resetMockState(request);
    });

    test("PO lifecycle: create → finalize (ordered) → cancel", async ({ page }) => {
        await loginAs(page, "owner_admin");
        await page.goto("/admin/purchase/order/new", { waitUntil: "networkidle" });

        // Select supplier
        await selectCommandOption(page, "#po-supplier-field", "Supplier Kain Bandung");

        // Search product via PO barcode box
        const barcodeInput = page.locator('#po-barcode-box input:not([type="checkbox"])').first();
        await expect(barcodeInput).toBeVisible({ timeout: 15000 });
        await barcodeInput.fill("POS-GRS-01");
        const option = page
            .locator('#po-barcode-box [data-index], [data-index]')
            .filter({ hasText: "Air Mineral Dus 600ml" })
            .first();
        await expect(option).toBeVisible({ timeout: 10000 });
        await option.click();

        // Finalize PO
        await page.getByRole("button", { name: "Proses PO" }).click();
        await expect(page.getByRole("dialog")).toBeVisible({ timeout: 10000 });
        await page.getByRole("button", { name: "Ya, Proses" }).click();

        await page.waitForURL(/\/admin\/purchase\/order\/(?!new$)[^/]+$/, { timeout: 20000 });
        await expect(page.getByText("PO-202612-011")).toBeVisible({ timeout: 15000 });

        // Return to list to cancel newly created PO
        await page.goto("/admin/purchase/order", { waitUntil: "networkidle" });
        const row = page.locator("tr").filter({ hasText: "PO-202612-011" }).first();
        await expect(row).toBeVisible({ timeout: 10000 });
        const cancelBtn = row.locator("button").last();
        await cancelBtn.click();

        await expect(page.getByRole("dialog")).toBeVisible({ timeout: 10000 });
        await page.getByRole("button", { name: "Ya, Batalkan" }).click();
        await expect(page.getByText("Purchase Order berhasil dibatalkan.")).toBeVisible({
            timeout: 10000,
        });
    });

    test("Receiving with Price Alert & Credit DP > invoice guard (W4-B2)", async ({ page }) => {
        await loginAs(page, "owner_admin");
        await page.goto("/admin/purchase/receiving/new", { waitUntil: "networkidle" });

        await selectCommandOption(page, "#rec-supplier-field", "Supplier Kain Bandung");

        // Add product
        const barcodeInput = page.locator('#rec-barcode-box input:not([type="checkbox"])').first();
        await barcodeInput.fill("POS-GRS-01");
        const option = page
            .locator('#rec-barcode-box [data-index], [data-index]')
            .filter({ hasText: "Air Mineral Dus 600ml" })
            .first();
        await expect(option).toBeVisible({ timeout: 10000 });
        await option.click();

        // Trigger price change (default buy price 35000 → change to 40000)
        const priceInput = page.locator("#rec-items-table input").nth(1);
        await expect(priceInput).toBeVisible({ timeout: 10000 });
        await priceInput.fill("40000");

        await page.getByRole("button", { name: "Proses Penerimaan" }).click();

        // Price Alert Dialog must appear after price change
        await expect(page.getByText("Peringatan Perubahan Harga Beli")).toBeVisible({
            timeout: 15000,
        });
        await page.getByRole("button", { name: "Lewati Update Harga Jual" }).click();

        // Finalize dialog opens
        await expect(page.getByText("Konfirmasi Finalisasi Penerimaan")).toBeVisible({
            timeout: 15000,
        });

        // Switch to Credit & assert DP > nilai_faktur blocked (W4-B2)
        await page.getByRole("button", { name: "Kredit (Hutang)" }).click();
        const dpInput = page.locator("#finalize-payment-method-toggle input").last();
        await expect(dpInput).toBeVisible({ timeout: 10000 });
        await dpInput.fill("999999999");
        await page.locator('button[type="submit"]').last().click();
        await expect(page.getByText(/DP tidak boleh melebihi nilai faktur/i)).toBeVisible({
            timeout: 10000,
        });

        await dpInput.fill("0");
        await page.locator('button[type="submit"]').last().click();
        await page.waitForURL("**/admin/purchase/receiving", { timeout: 45000 });
    });

    test("Payment overpayment block → partial payment → void & Return returnable items (W4-B1, W4-B3)", async ({
        page,
    }) => {
        await loginAs(page, "owner_admin");
        await page.goto("/admin/purchase/payment/new?receiving_uid=rec-1", {
            waitUntil: "networkidle",
        });

        // Verify DebtSummary renders using fixed payment summary unwrap (W4-B3)
        await expect(page.locator("#pay-summary-card")).toBeVisible({ timeout: 15000 });
        await expect(page.locator("#pay-remaining-debt-box")).toContainText("350.000", {
            timeout: 15000,
        });

        // Select cash account
        await selectCommandOption(page, "#pay-cash-account-field", "Kas Utama");

        // Verify overpayment is blocked (W4-B3)
        const amountInput = page.locator("#pay-amount-field input").first();
        await expect(amountInput).toBeVisible({ timeout: 10000 });
        await amountInput.fill("500000");
        await page.locator("#pay-submit-button").click();
        await expect(page.getByText(/melebihi sisa hutang/i)).toBeVisible({ timeout: 10000 });

        // Submit partial payment 150000
        await amountInput.fill("150000");
        await page.locator("#pay-submit-button").click();
        await expect(page.getByRole("dialog")).toBeVisible({ timeout: 10000 });
        await page.getByRole("button", { name: "Ya, Simpan" }).click();

        await page.waitForURL("**/admin/purchase/payment", { timeout: 20000 });
        await expect(page.getByText("PAY-202612-011")).toBeVisible({ timeout: 15000 });

        // Void the payment with a reason
        const payRow = page.locator("tr").filter({ hasText: "PAY-202612-011" }).first();
        await payRow.locator("button").last().click();
        await expect(page.getByText("Batalkan Pembayaran (Void)")).toBeVisible({ timeout: 10000 });
        await page.locator("textarea").first().fill("Salah nominal");
        await page.getByRole("button", { name: /Ya, Batalkan Pembayaran/i }).click();
        await expect(page.getByText(/berhasil dibatalkan \(void\)/i)).toBeVisible({
            timeout: 10000,
        });

        // Navigate to Return page, select rec-1, and verify returnable items load
        await page.goto("/admin/purchase/return/new", { waitUntil: "networkidle" });
        await expect(page.getByText("Buat Retur Pembelian Baru")).toBeVisible({ timeout: 15000 });
        await selectCommandOption(page, "#ret-receiving-field", "RCV-202612-001");
        await expect(page.locator("table").getByText("Air Mineral Dus 600ml").first()).toBeVisible({
            timeout: 15000,
        });
    });

    test("Branch policy branch_can_direct_purchase=false blocks list & direct /new URL (W4-B5) + mobile 375px", async ({
        page,
        request,
    }) => {
        await setMockState(request, {
            storeUid: "store-2",
            settings: { branch_can_direct_purchase: "false" },
        });
        await loginAs(page, "manager_branch");

        // List button disabled
        await page.goto("/admin/purchase/order", { waitUntil: "networkidle" });
        await expect(page.locator("#btn-create-po")).toBeDisabled({ timeout: 30000 });
        await page.setViewportSize({ width: 375, height: 812 });
        await assertNoHorizontalOverflow(page);

        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto("/admin/purchase/receiving", { waitUntil: "networkidle" });
        await expect(page.locator("#btn-create-receiving")).toBeDisabled({ timeout: 30000 });

        // Direct URLs blocked (W4-B5)
        await page.goto("/admin/purchase/order/new", { waitUntil: "networkidle" });
        await expect(page.getByText("Pembelian Langsung Dinonaktifkan")).toBeVisible({
            timeout: 15000,
        });

        await page.goto("/admin/purchase/receiving/new", { waitUntil: "networkidle" });
        await expect(page.getByText("Pembelian Langsung Dinonaktifkan")).toBeVisible({
            timeout: 15000,
        });
    });
});
