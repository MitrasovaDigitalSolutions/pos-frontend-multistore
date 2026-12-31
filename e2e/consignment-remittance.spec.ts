import { expect, test, type Page } from "@playwright/test";
import { assertNoHorizontalOverflow, loginAs, resetMockState } from "./fixtures/auth";

async function selectDialogOption(page: Page, trigger: ReturnType<Page["locator"]>, optionText: string) {
    await trigger.click();
    const dialog = page.getByRole("dialog").last();
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await dialog.getByText(optionText, { exact: false }).first().click();
}

test.describe("Wave 5 — Consignment, Remittance & RBAC Guards", () => {
    test.beforeEach(async ({ request }) => {
        await resetMockState(request);
    });

    test("Consignment overpayment guard, settlement, and mobile 375px", async ({ page }) => {
        await loginAs(page, "owner_admin");

        // 1. Create page loads cleanly & shows date/supplier fields
        await page.goto("/admin/consignment/create", { waitUntil: "domcontentloaded" });
        await expect(page.locator("#cons-header-card")).toBeVisible({ timeout: 45000 });
        await expect(page.locator("#cons-due-date-field")).toBeVisible();

        // 2. Payment page: overpayment > sisa_hutang (120.000) must be blocked (W5-B6)
        await page.goto("/admin/consignment/payment", { waitUntil: "domcontentloaded" });
        await expect(page.getByText("CNS-202612-001")).toBeVisible({ timeout: 45000 });

        await page.locator("#cons-btn-pay-0 button").first().click();
        const payDialog = page.getByRole("dialog").last();
        await expect(payDialog).toBeVisible({ timeout: 10000 });
        await expect(payDialog.getByText("Pelunasan & Penutupan Konsinyasi")).toBeVisible();

        // Select cash account
        await selectDialogOption(
            page,
            payDialog.locator("#cons-dialog-cash-account button").first(),
            "Kas Utama"
        );

        // Try overpayment (200.000 > 120.000) — FormNumberInput clamps value to max sisaHutang (120.000)
        const nominalInput = payDialog.locator("#cons-dialog-amount-notes input").first();
        await nominalInput.fill("200000");
        await expect(nominalInput).toHaveValue("120.000");

        // Submit clamped exact sisa_hutang (120.000) and verify consignment closes as Lunas
        await payDialog.locator("#cons-dialog-submit-btn").click();
        await expect(payDialog).toBeHidden({ timeout: 15000 });
        await expect(page.getByText(/berhasil/i).first()).toBeVisible({ timeout: 10000 });
        await expect(page.locator("tr", { hasText: "CNS-202612-001" }).getByText("Lunas")).toBeVisible({
            timeout: 10000,
        });

        await page.setViewportSize({ width: 375, height: 812 });
        await page.waitForTimeout(300);
        await assertNoHorizontalOverflow(page);
    });

    test("Branch remittance submission and HQ verification across isolated browser contexts + mobile 375px", async ({
        page,
        browser,
    }) => {
        // 1. Branch manager submits remittance
        await loginAs(page, "manager_branch");
        await page.goto("/admin/remittance", { waitUntil: "domcontentloaded" });
        await expect(page.getByText("Setoran Cabang ke Pusat")).toBeVisible({ timeout: 45000 });
        await expect(page.getByText("TRX-CBG-001").first()).toBeVisible({ timeout: 20000 });

        await page.getByRole("button", { name: /Setor/i }).first().click();
        const rmtDialog = page.locator("#create-remittance-dialog");
        await expect(rmtDialog).toBeVisible({ timeout: 10000 });

        // Select source cash account (Kas Utama has Rp 12.500.000 >= Rp 180.000)
        await selectDialogOption(
            page,
            rmtDialog.getByRole("button", { name: /Pilih akun kas/i }).first(),
            "Kas Utama"
        );
        await rmtDialog.locator('input[name="catatan"]').fill("Ref BCA E2E 9988");
        await rmtDialog.locator('button[type="submit"]').click();
        await expect(rmtDialog).toBeHidden({ timeout: 15000 });
        await expect(page.getByText(/berhasil diajukan/i).first()).toBeVisible({ timeout: 10000 });

        // Mobile check on branch remittance page
        await page.setViewportSize({ width: 375, height: 812 });
        await page.waitForTimeout(300);
        await assertNoHorizontalOverflow(page);

        // 2. HQ owner verifies remittance in an isolated browser context
        const hqContext = await browser.newContext();
        const hqPage = await hqContext.newPage();
        try {
            await loginAs(hqPage, "owner_admin");
            await hqPage.goto("/admin/remittance/verify", { waitUntil: "domcontentloaded" });
            await expect(hqPage.getByText("Verifikasi Setoran Cabang")).toBeVisible({ timeout: 45000 });
            await expect(hqPage.getByText("Miset Cabang Timur").first()).toBeVisible({ timeout: 20000 });

            // Open approval dialog & confirm verification
            const approveBtn = hqPage.getByRole("button", { name: /^Terima$/i }).first();
            await approveBtn.click();
            const confirmDialog = hqPage.getByRole("dialog").last();
            await expect(confirmDialog).toBeVisible({ timeout: 10000 });
            await expect(confirmDialog.getByText("Konfirmasi Verifikasi Setoran")).toBeVisible();
            await confirmDialog.getByRole("button", { name: /Verifikasi & Terima Dana/i }).click();
            await expect(hqPage.getByText(/berhasil diverifikasi/i).first()).toBeVisible({ timeout: 15000 });

            await hqPage.setViewportSize({ width: 375, height: 812 });
            await hqPage.waitForTimeout(300);
            await assertNoHorizontalOverflow(hqPage);
        } finally {
            await hqContext.close();
        }
    });

    test("RBAC direct-URL AccessDeniedState guard for operator_prod across Wave 5 routes", async ({
        page,
    }) => {
        await loginAs(page, "operator_prod");
        const restrictedRoutes = [
            "/admin/cash-accounts",
            "/admin/expenses",
            "/admin/consignment",
            "/admin/remittance",
            "/admin/remittance/verify",
        ];

        for (const route of restrictedRoutes) {
            await page.goto(route, { waitUntil: "domcontentloaded" });
            await expect(page.getByText("Akses Ditolak").first()).toBeVisible({ timeout: 45000 });
        }
    });
});
