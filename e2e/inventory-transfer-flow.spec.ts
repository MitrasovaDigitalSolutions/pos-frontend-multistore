import { expect, test, type Page } from "@playwright/test";
import {
    assertNoHorizontalOverflow,
    loginAs,
    resetMockState,
    setMockState,
    submitLogin,
} from "./fixtures/auth";

async function resetBrowserSession(page: Page) {
    await page.context().clearCookies();
    await page.evaluate(() => {
        localStorage.clear();
        sessionStorage.clear();
    });
}

async function loginAsMultiAdmin(page: Page, storeName = "Miset Konveksi") {
    await submitLogin(page, "multi_admin");
    await expect(page.getByText("Kerja Di Mana Hari Ini?")).toBeVisible({ timeout: 30000 });
    if (storeName !== "Miset Konveksi") {
        await page.getByRole("button", { name: /Miset Konveksi/i }).click();
        await page.getByText(storeName, { exact: true }).first().click();
    }
    await page.getByRole("button", { name: /Konfirmasi & Lanjutkan/i }).click();
    await page.waitForURL("**/admin**", { timeout: 90000, waitUntil: "commit" });
}

async function selectCommandByLabel(page: Page, containerSelector: string, optionText: string) {
    const trigger = page.locator(containerSelector).locator("button").first();
    await expect(trigger).toBeVisible({ timeout: 20000 });
    await trigger.click();
    const dialog = page.getByRole("dialog").last();
    await expect(dialog).toBeVisible({ timeout: 15000 });
    const opt = dialog.getByText(optionText, { exact: false }).first();
    await expect(opt).toBeVisible({ timeout: 15000 });
    await opt.click();
}

test.describe("Wave 4 — Inventory, Opname, Ledger & Transfer Flows", () => {
    test.beforeEach(async ({ request }) => {
        await resetMockState(request);
    });

    test("Stock Opname manual create → scan → finalize → Ledger entry & policy block (W4-B6)", async ({
        page,
        request,
    }) => {
        await loginAs(page, "owner_admin");
        await page.goto("/admin/inventory/stock-opname", { waitUntil: "networkidle" });

        // Create manual opname
        await expect(page.locator("#btn-new-opname")).toBeVisible({ timeout: 30000 });
        await page.locator("#btn-new-opname").click();
        await page.locator("#opname-tab-manual-btn").click();
        await page.locator("#opname-manual-notes-input").fill("Audit Gudang Wave 4");
        await page.locator("#opname-manual-submit-btn").click();

        await page.waitForURL("**/admin/inventory/stock-opname/**/items", { timeout: 45000 });
        await expect(page.locator("#barcode-scanner-section")).toBeVisible({ timeout: 15000 });

        // Scan barcode via scanner card
        const scanInput = page.locator("#barcode-scanner-section input").first();
        await scanInput.fill("POS-GRS-01");
        await scanInput.press("Enter");
        await expect(page.getByText(/Air Mineral Dus 600ml/i).first()).toBeVisible({
            timeout: 15000,
        });

        // Finalize opname
        await page.getByRole("button", { name: /Finalisasi/i }).first().click();
        await expect(page.getByRole("dialog")).toBeVisible({ timeout: 10000 });
        await page.getByRole("button", { name: /Ya, Finalisasi/i }).click();

        await page.waitForURL("**/admin/inventory/stock-opname", { timeout: 20000 });

        // Verify Ledger records opname movement
        await page.goto("/admin/inventory/stock-ledger", { waitUntil: "networkidle" });
        await expect(page.locator("#movement-ledger-table")).toContainText("Opname", {
            timeout: 15000,
        });

        // Verify branch policy blocks opname on store-2 (W4-B6)
        await setMockState(request, {
            storeUid: "store-2",
            settings: { branch_can_stock_opname: "false" },
        });
        await resetBrowserSession(page);
        await loginAs(page, "manager_branch");
        await page.goto("/admin/inventory/stock-opname", { waitUntil: "networkidle" });
        await expect(page.locator("#btn-new-opname")).toBeDisabled({ timeout: 15000 });
        await page.goto("/admin/inventory/stock-opname/opn-completed-1/items", {
            waitUntil: "networkidle",
        });
        await expect(page.getByText("Stock Opname Dinonaktifkan")).toBeVisible({ timeout: 15000 });
    });

    test("Request Transfer branch → HQ incoming detail send creates draft transfer", async ({
        page,
    }) => {
        await loginAsMultiAdmin(page, "Miset Konveksi");

        await page.goto("/admin/request-transfer/create", { waitUntil: "networkidle" });
        await selectCommandByLabel(page, "#req-target-store", "Miset Cabang Timur");

        const barcodeInput = page.locator('#req-barcode-box input:not([type="checkbox"])').first();
        await expect(barcodeInput).toBeVisible({ timeout: 15000 });
        await barcodeInput.fill("POS-GRS-01");
        const opt = page
            .locator('#req-barcode-box [data-index], [data-index]')
            .filter({ hasText: "Air Mineral Dus 600ml" })
            .first();
        await expect(opt).toBeVisible({ timeout: 10000 });
        await opt.click();
        await page.getByRole("button", { name: /Kirim Request/i }).click();
        await page.waitForURL("**/admin/request-transfer", { timeout: 20000 });

        // Open incoming list → detail → send transfer
        await page.goto("/admin/request-transfer/incoming", { waitUntil: "networkidle" });
        const incomingRow = page.locator("#req-incoming-row-0").first();
        await expect(incomingRow).toBeVisible({ timeout: 15000 });
        const rowViewBtn = page.locator("tbody tr").first().locator("button").first();
        await rowViewBtn.click();

        await page.waitForURL("**/admin/request-transfer/incoming/detail?summary_uid=*", {
            timeout: 20000,
        });
        await expect(page.getByText("Stok Cukup")).toBeVisible({ timeout: 15000 });
        await page.locator("#req-incoming-btn-send").click();
        await expect(page.getByRole("dialog")).toBeVisible({ timeout: 10000 });
        await page.getByRole("button", { name: "Ya, Kirim Transfer" }).click();
        await expect(
            page.getByText("Transfer stok draft berhasil dibuat per cabang."),
        ).toBeVisible({ timeout: 15000 });

        // Mobile viewport overflow check
        await page.setViewportSize({ width: 375, height: 812 });
        await assertNoHorizontalOverflow(page);
    });

    test("Stock Transfer konsinyasi_internal create → finalize → receive discrepancy → validate & mobile 375px", async ({
        page,
        browser,
    }) => {
        await loginAsMultiAdmin(page, "Miset Konveksi");
        await page.goto("/admin/inventory/stock-transfer/new", { waitUntil: "networkidle" });

        // Select destination store (Cabang Timur)
        await selectCommandByLabel(page, "#transfer-route-box", "Miset Cabang Timur");

        // Switch transfer type to Konsinyasi Internal
        await page.getByRole("button", { name: /Konsinyasi Internal/i }).click();

        // Add product
        const barcodeInput = page.locator('#transfer-barcode-box input:not([type="checkbox"])').first();
        await expect(barcodeInput).toBeVisible({ timeout: 15000 });
        await barcodeInput.fill("POS-GRS-01");
        const prodOpt = page
            .locator('#transfer-barcode-box [data-index], [data-index]')
            .filter({ hasText: "Air Mineral Dus 600ml" })
            .first();
        await expect(prodOpt).toBeVisible({ timeout: 10000 });
        await prodOpt.click();

        // Bump sent qty to 5 so branch can receive 3 (discrepancy)
        const addQtyBtn = page.getByRole("button", { name: "Tambah kuantitas" }).first();
        await expect(addQtyBtn).toBeVisible({ timeout: 10000 });
        for (let i = 0; i < 4; i++) {
            await addQtyBtn.click();
        }
        await expect(page.getByText(/1 Produk \(5 unit\)/i)).toBeVisible({ timeout: 5000 });

        // Save Draft Transfer
        await page.getByRole("button", { name: /Simpan|Buat Draft/i }).last().click();
        await page.waitForURL("**/admin/inventory/stock-transfer/trf-*", { timeout: 20000 });
        const transferUrl = page.url();
        await expect(page.locator("#transfer-detail-header")).toBeVisible({ timeout: 15000 });

        // Finalize Draft → Sent
        await page.getByRole("button", { name: /Kirim Transfer|Kirim \/ Finalize Transfer/i }).click();
        await expect(page.getByRole("dialog")).toBeVisible({ timeout: 10000 });
        await page.getByRole("button", { name: "Ya, Kirim Transfer" }).click();
        await expect(page.getByText(/Dikirim|Sent/i).first()).toBeVisible({ timeout: 15000 });

        // Open isolated context for branch manager (store-2) to receive with discrepancy (3 of 5)
        const branchCtx = await browser.newContext();
        const branchPage = await branchCtx.newPage();
        try {
            await loginAs(branchPage, "manager_branch");
            await branchPage.goto(transferUrl, { waitUntil: "networkidle" });
            const receiveQty = branchPage.locator("#transfer-receive-qty-0");
            await expect(receiveQty).toBeVisible({ timeout: 15000 });
            await receiveQty.fill("3");
            await branchPage.getByRole("button", { name: "Terima", exact: true }).first().click();
            await expect(branchPage.locator("#transfer-dialog-confirm-receive")).toBeVisible({
                timeout: 10000,
            });
            await branchPage.locator("#transfer-dialog-btn-submit").click();
            await expect(branchPage.getByText(/Menunggu Validasi/i).first()).toBeVisible({
                timeout: 15000,
            });
        } finally {
            await branchCtx.close();
        }

        // HQ page is still logged in as multi_admin (store-1): reload and validate discrepancy → Selesai
        await page.goto(transferUrl, { waitUntil: "networkidle" });
        const validateBtn = page.locator("#transfer-btn-validate-approve-0");
        await expect(validateBtn).toBeVisible({ timeout: 15000 });
        await validateBtn.click();
        await expect(page.getByRole("dialog")).toBeVisible({ timeout: 10000 });
        await page.getByRole("dialog").getByRole("button", { name: /Ya|Setujui|Validasi/i }).last().click();
        await expect(page.getByText(/Selesai|Finish/i).first()).toBeVisible({ timeout: 15000 });

        // Mobile viewport overflow check on list page
        await page.goto("/admin/inventory/stock-transfer", { waitUntil: "networkidle" });
        await page.setViewportSize({ width: 375, height: 812 });
        await assertNoHorizontalOverflow(page);
    });
});
