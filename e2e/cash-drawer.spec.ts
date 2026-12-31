import { expect, test } from "@playwright/test";
import {
    assertNoHorizontalOverflow,
    loginAs,
    mockPrinterServiceReady,
    resetMockState,
    selectProductViaBarcode,
    setMockState,
} from "./fixtures/auth";

test.describe("Wave 2 — Cash Drawer & Shift Lifecycle", () => {
    test.beforeEach(async ({ page, request }) => {
        await resetMockState(request);
        await mockPrinterServiceReady(page);
    });

    test("buka shift, cash in, cash out, blok tutup shift saat cart aktif, lalu tutup shift bersih", async ({
        page,
    }) => {
        await loginAs(page, "owner_admin");
        await page.goto("/checkout", { waitUntil: "networkidle" });

        // 1. Buka Shift modal auto-opens
        await expect(page.getByText("Buka Shift Laci Kasir")).toBeVisible({ timeout: 30000 });
        await page.locator('#cash-drawer-opening-balance input').fill("500000");
        await page.locator('input[name="opening_note"]').fill("Modal shift pagi");
        await page.locator("#cash-drawer-start-shift-btn").click();

        // Shift starts cleanly without auto-opening InfoSesiAktifModal (Opsi B)
        await expect(page.getByText("Buka Shift Laci Kasir")).toBeHidden({ timeout: 20000 });
        await expect(page.locator("#topbar-cash-drawer-btn")).toContainText("Info Laci Kasir", {
            timeout: 20000,
        });
        await expect(page.getByText("Laci Kasir — Shift Aktif")).toHaveCount(0);

        // Open Info Sesi Aktif manually via topbar button
        await page.locator("#topbar-cash-drawer-btn").click();
        await expect(page.getByText("Laci Kasir — Shift Aktif")).toBeVisible({ timeout: 20000 });
        await expect(page.getByText("Rp 500.000").first()).toBeVisible();

        // 2. Cash In Rp 100.000 -> expected cash Rp 600.000
        await page.getByRole("button", { name: /Cash In/i }).click();
        await expect(page.getByText(/Cash In — Uang Masuk/i)).toBeVisible();
        await page.locator('input[name="amount"]').fill("100000");
        await page.locator('input[name="note"]').fill("Tambah receh");
        await page.getByRole("button", { name: /Simpan Cash In/i }).click();

        await expect(page.getByText(/Pencatatan Cash In berhasil/i)).toBeVisible({ timeout: 15000 });
        await expect(page.getByText("Rp 600.000").first()).toBeVisible();

        // 3. Cash Out Rp 50.000 -> expected cash Rp 550.000
        await page.getByRole("button", { name: /Cash Out/i }).click();
        await expect(page.getByText(/Cash Out — Uang Keluar/i)).toBeVisible();
        await page.locator('input[name="amount"]').fill("50000");
        await page.locator('input[name="note"]').fill("Beli plastik");
        await page.getByRole("button", { name: /Simpan Cash Out/i }).click();

        await expect(page.getByText(/Pencatatan Cash Out berhasil/i)).toBeVisible({ timeout: 15000 });
        await expect(page.getByText("Rp 550.000").first()).toBeVisible();

        // Close info modal, add 1 product to cart, verify Close Shift is blocked
        await page.keyboard.press("Escape");
        await selectProductViaBarcode(page, "POS-GRS-01", "Air Mineral Dus 600ml");
        await expect(page.locator("#checkout-cart-table").getByText("Air Mineral Dus 600ml").first()).toBeVisible({ timeout: 15000 });

        // Reopen shift info and attempt close shift
        await page.getByRole("button", { name: "Info Laci Kasir" }).click();
        await expect(page.getByText("Laci Kasir — Shift Aktif")).toBeVisible({ timeout: 15000 });
        await page.getByRole("button", { name: "Akhiri Shift Kasir (Tutup Sesi)" }).click();
        await page.getByRole("button", { name: /Tutup Sesi & Setor Kas/i }).click();
        await expect(page.getByText(/Masih terdapat transaksi gantung/i)).toBeVisible({ timeout: 15000 });

        // Void cart and close shift cleanly (modal disallows Escape while on close_shift subview)
        await page.getByRole("button", { name: "Batal" }).click();
        await page.getByRole("button", { name: "Tutup", exact: true }).click();
        await page.locator("#btn-void").click();
        await page.locator("#btn-confirm-void").click();
        await expect(page.getByText(/Transaksi dibatalkan/i)).toBeVisible({ timeout: 15000 });

        await page.getByRole("button", { name: "Info Laci Kasir" }).click();
        await expect(page.getByText("Laci Kasir — Shift Aktif")).toBeVisible({ timeout: 15000 });
        await page.getByRole("button", { name: "Akhiri Shift Kasir (Tutup Sesi)" }).click();
        await page.getByRole("button", { name: /Tutup Sesi & Setor Kas/i }).click();
        await expect(page.getByText(/berhasil ditutup/i)).toBeVisible({ timeout: 15000 });
    });

    test("audit riwayat sesi kasir di /admin/cash-drawer & responsivitas mobile 375px", async ({
        page,
        request,
    }) => {
        await setMockState(request, {
            cashDrawerSessions: [
                {
                    uid: "shift-hist-1",
                    user_uid: "user-admin",
                    user: { uid: "user-admin", name: "Miset Owner", username: "owner_admin" },
                    opening_balance: 500000,
                    expected_cash: 750000,
                    cash_sales_total: 250000,
                    cash_in_total: 0,
                    cash_out_total: 0,
                    actual_closing_balance: 750000,
                    difference: 0,
                    status: "closed",
                    opened_at: "2026-12-30T01:00:00Z",
                    closed_at: "2026-12-30T09:00:00Z",
                    movements: [],
                    transactions: [],
                },
            ],
        });

        await loginAs(page, "owner_admin");
        await page.goto("/admin/cash-drawer", { waitUntil: "networkidle" });

        await expect(page.getByText("Miset Owner").first()).toBeVisible({ timeout: 20000 });
        await expect(page.getByText("Ditutup").first()).toBeVisible();
        await expect(page.getByText("Rp 750.000").first()).toBeVisible();

        // Mobile 375px overflow check
        await page.setViewportSize({ width: 375, height: 812 });
        await assertNoHorizontalOverflow(page);
    });
});
