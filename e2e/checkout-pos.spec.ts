import { expect, test, type Page } from "@playwright/test";
import {
    assertNoHorizontalOverflow,
    loginAs,
    mockPrinterServiceReady,
    resetMockState,
    selectProductViaBarcode,
    setMockState,
} from "./fixtures/auth";

async function openShiftOnCheckout(page: Page, openingBalance = "500000") {
    await page.goto("/checkout", { waitUntil: "networkidle" });
    await expect(page.getByText("Buka Shift Laci Kasir")).toBeVisible({ timeout: 30000 });
    await page.locator("#cash-drawer-opening-balance input").fill(openingBalance);
    await page.locator("#cash-drawer-start-shift-btn").click();
    await expect(page.getByText("Buka Shift Laci Kasir")).toBeHidden({ timeout: 20000 });
    await expect(page.locator("#topbar-cash-drawer-btn")).toContainText("Info Laci Kasir", {
        timeout: 20000,
    });
    await expect(page.getByText("Laci Kasir — Shift Aktif")).toHaveCount(0);
}

function getBarcodeInput(page: Page) {
    return page.locator("#barcode-input input").first();
}

test.describe("Wave 2 — POS Checkout, Offline Sync & Transactions", () => {
    test.beforeEach(async ({ page, request }) => {
        await resetMockState(request);
        await mockPrinterServiceReady(page);
    });

    test("grosir otomatis, jasa stok 0, tolak stok habis/bahan baku, diskon, PPN 11%, dan bayar tunai", async ({
        page,
        request,
    }) => {
        await setMockState(request, { settings: { tax_rate_ppn: "11" } });
        await loginAs(page, "owner_admin");
        await openShiftOnCheckout(page);

        const barcodeInput = getBarcodeInput(page);

        // 1. Add wholesale product POS-GRS-01 and bump qty to 7 (5 grosir @ 42k + 2 normal @ 50k = 310k)
        await selectProductViaBarcode(page, "POS-GRS-01", "Air Mineral Dus 600ml");
        await expect(page.locator("#checkout-cart-table").getByText("Air Mineral Dus 600ml").first()).toBeVisible({ timeout: 15000 });

        const qtyInput = page.locator('input[name="qty"]').first();
        await qtyInput.fill("7");
        await qtyInput.blur();

        await expect(page.getByText(/Grosir:\s*5x/i).first()).toBeVisible({ timeout: 15000 });
        await expect(page.getByText(/Normal:\s*2x/i).first()).toBeVisible();

        // 2. Add service item (stok 0 allowed)
        await selectProductViaBarcode(page, "POS-JASA-01", "Jasa Bungkus Kado");
        await expect(page.locator("#checkout-cart-table").getByText("Jasa Bungkus Kado").first()).toBeVisible({ timeout: 15000 });

        // 3. Reject out-of-stock regular item & filter out raw material
        await selectProductViaBarcode(page, "POS-EMPTY-01", "Snack Stok Kosong");
        await expect(page.getByText(/habis/i).first()).toBeVisible({ timeout: 15000 });

        await barcodeInput.fill("MAT-KAIN-24S");
        await page.waitForTimeout(500);
        await expect(
            page.locator("#barcode-input [data-index]").filter({ hasText: "Kain Combed" })
        ).toHaveCount(0);
        await barcodeInput.fill("");

        // 4. Apply nominal discount 10000 -> subtotal 325.000, disc 10.000, PPN 11% = 34.650, grandTotal = 349.650
        await page.locator('#discount-section input[type="text"]').fill("10000");
        await expect(page.locator("#grand-total-display")).toContainText("349.650");

        // 5. Pay Cash with overpay (400000) -> kembalian 50.350
        await page.locator("#btn-bayar-sekarang").click();
        await expect(page.getByText("Proses Pembayaran")).toBeVisible({ timeout: 15000 });
        await page.locator('input[name="cashReceived"]').fill("400000");
        await expect(page.getByText(/50\.350/).first()).toBeVisible();
        await page.getByRole("button", { name: "SELESAI & CETAK" }).click();

        await expect(page.getByText("Pembayaran Sukses!")).toBeVisible({ timeout: 20000 });
    });

    test("hold & recall menjaga diskon (W2-B5), void draft, serta pembayaran kartu & hutang member", async ({
        page,
    }) => {
        await loginAs(page, "owner_admin");
        await openShiftOnCheckout(page);

        // Cart A: 1x POS-GRS-01 (50k) + 10% discount
        await selectProductViaBarcode(page, "POS-GRS-01", "Air Mineral Dus 600ml");
        await expect(page.locator("#checkout-cart-table").getByText("Air Mineral Dus 600ml").first()).toBeVisible({ timeout: 15000 });
        await page.locator("#discount-section").getByRole("button", { name: "%" }).click();
        await page.locator('#discount-section input[type="number"]').fill("10");
        await expect(page.locator("#grand-total-display")).toContainText("45.000");

        // Hold Cart A
        await page.locator("#btn-hold").click();
        await expect(page.getByText(/Transaksi di-hold/i)).toBeVisible({ timeout: 15000 });

        // Cart B: 1x POS-JASA-01 (15k) + Rp 5.000 discount
        await selectProductViaBarcode(page, "POS-JASA-01", "Jasa Bungkus Kado");
        await expect(page.locator("#checkout-cart-table").getByText("Jasa Bungkus Kado").first()).toBeVisible({ timeout: 15000 });
        await page.locator('#discount-section input[type="text"]').fill("5000");
        await expect(page.locator("#grand-total-display")).toContainText("10.000");

        // Recall Cart A -> auto-holds Cart B WITH its Rp 5.000 discount!
        await page.locator("#btn-recall").click();
        await expect(page.locator("#hold-item-first")).toBeVisible({ timeout: 15000 });
        await page.locator("#btn-recall-first").click();
        await expect(page.locator("#grand-total-display")).toContainText("45.000");

        // Recall Cart B and verify Rp 5.000 discount was preserved (total 10.000)
        await page.locator("#btn-recall").click();
        await expect(page.locator("#hold-item-first")).toBeVisible({ timeout: 15000 });
        await page.locator("#btn-recall-first").click();
        await expect(page.locator("#grand-total-display")).toContainText("10.000");

        // Pay Card (debit)
        await page.locator("#btn-bayar-sekarang").click();
        await page.getByRole("button", { name: /Kartu|Card/i }).first().click();
        await page.locator('input[name="cardLast4"]').fill("1234");
        await page.getByRole("button", { name: "SELESAI & CETAK" }).click();
        await expect(page.getByText("Pembayaran Sukses!")).toBeVisible({ timeout: 20000 });
        await page.keyboard.press("Escape");

        // Select member Budi Santoso & Pay Debt
        await page.locator("#member-selection-card").getByRole("button", { name: /Pilih member/i }).click();
        await page.getByText(/Budi Santoso/i).first().click();
        await selectProductViaBarcode(page, "POS-GRS-01", "Air Mineral Dus 600ml");
        await expect(page.locator("#checkout-cart-table").getByText("Air Mineral Dus 600ml").first()).toBeVisible({ timeout: 15000 });

        await page.locator("#btn-bayar-sekarang").click();
        await page.getByRole("button", { name: /Hutang|Debt/i }).first().click();
        await page.locator('input[name="cashReceived"]').fill("10000");
        await page.getByRole("button", { name: "SIMPAN & CETAK" }).click();
        await expect(page.getByText("Pembayaran Sukses!")).toBeVisible({ timeout: 20000 });
    });

    test("kebijakan cabang mengunci diskon manual & tampilan mobile 375x812 tanpa overflow", async ({
        page,
    }) => {
        await loginAs(page, "manager_branch");
        await openShiftOnCheckout(page);

        await expect(page.getByText("Dinonaktifkan Pusat")).toBeVisible({ timeout: 15000 });
        await expect(page.locator("#discount-section input").first()).toBeDisabled();

        // Mobile 375x812 tab switch & overflow check
        await page.setViewportSize({ width: 375, height: 812 });
        await page.getByRole("button", { name: /Ringkasan & Bayar/i }).click();
        await assertNoHorizontalOverflow(page);
        await page.getByRole("button", { name: /Keranjang/i }).click();
        await assertNoHorizontalOverflow(page);
    });

    test("transaksi grosir offline (W2-B2), sync saat online, serta detail & void di /admin/transactions", async ({
        page,
        context,
        request,
    }) => {
        await setMockState(request, {
            transactions: [
                {
                    uid: "trx-remitted-1",
                    nomor_transaksi: "TRX-REMIT-001",
                    tanggal_transaksi: "2026-12-30T08:00:00Z",
                    created_at: "2026-12-30T08:00:00Z",
                    status: "completed",
                    user: { uid: "user-admin", name: "Miset Owner", nama: "Miset Owner" },
                    member: null,
                    metode_pembayaran: "cash",
                    subtotal: 50000,
                    diskon: 0,
                    pajak: 0,
                    total: 50000,
                    nominal_bayar: 50000,
                    kembalian: 0,
                    is_remitted: true,
                    remittance_status: "pending",
                    items: [],
                },
            ],
        });

        await loginAs(page, "owner_admin");
        await openShiftOnCheckout(page);

        // Ensure catalog synced to IndexedDB before going offline
        await selectProductViaBarcode(page, "POS-GRS-01", "Air Mineral Dus 600ml");
        await expect(page.locator("#checkout-cart-table").getByText("Air Mineral Dus 600ml").first()).toBeVisible({ timeout: 20000 });
        const qtyInput = page.locator('input[name="qty"]').first();
        await qtyInput.fill("5");
        await qtyInput.blur();
        await expect(page.locator("#grand-total-display")).toContainText("210.000");

        // Switch offline and pay cash
        await context.setOffline(true);
        await page.locator("#btn-bayar-sekarang").click();
        await page.locator('input[name="cashReceived"]').fill("210000");
        await page.getByRole("button", { name: "SELESAI & CETAK" }).click();

        // Verify offline receipt shows wholesale subtotal Rp 210.000 (NOT Rp 250.000)
        const receiptDialog = page.getByRole("dialog");
        await expect(receiptDialog.getByText("Pembayaran Sukses!")).toBeVisible({ timeout: 20000 });
        await expect(receiptDialog.getByText(/OFFLINE-/).first()).toBeVisible();
        await expect(receiptDialog.getByText("Potongan Grosir").first()).toBeVisible();
        await expect(receiptDialog.getByText("Rp 210.000").first()).toBeVisible();

        // Close receipt, go online, and trigger manual sync from OfflineTransactionsDialog
        await page.keyboard.press("Escape");
        await context.setOffline(false);

        const syncBtn = page.getByRole("button", { name: /Sinkronisasi 1 Transaksi/i });
        await expect(syncBtn).toBeVisible({ timeout: 20000 });
        await syncBtn.click();

        const selectAllCheckbox = page.locator(
            '#offline-transactions-table-wrap thead input[type="checkbox"]'
        );
        await expect(selectAllCheckbox).toBeVisible({ timeout: 15000 });
        await selectAllCheckbox.check();

        const sendSelectedBtn = page.locator("#btn-sync-selected");
        await expect(sendSelectedBtn).toBeEnabled({ timeout: 15000 });
        await sendSelectedBtn.click();

        await expect
            .poll(
                async () => {
                    const res = await request.get("http://127.0.0.1:18085/api/v1/transactions");
                    if (!res.ok()) return false;
                    const json = (await res.json()) as {
                        data?: Array<{ subtotal?: number; diskon_grosir?: number }>;
                    };
                    return (json.data ?? []).some(
                        (trx) => trx.subtotal === 210000 && trx.diskon_grosir === 40000
                    );
                },
                { timeout: 25000, intervals: [500, 1000, 1500] }
            )
            .toBe(true);

        await page.keyboard.press("Escape");

        // Navigate to /admin/transactions and verify remitted transaction blocks void
        await page.goto("/admin/transactions/trx-remitted-1", { waitUntil: "networkidle" });
        await expect(page.getByRole("heading", { name: /TRX-REMIT-001/ })).toBeVisible({ timeout: 20000 });
        await page.locator("#trx-detail-btn-void").click();
        await expect(page.getByText(/Transaksi Terkunci/i)).toBeVisible({ timeout: 15000 });
    });
});
