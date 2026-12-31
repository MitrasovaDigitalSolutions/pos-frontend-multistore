import { expect, test } from "@playwright/test";
import {
    assertNoHorizontalOverflow,
    loginAs,
    resetMockState,
    setMockState,
    submitLogin,
} from "./fixtures/auth";

test.describe("Wave 3 — Master Data & Katalog Multi-Toko", () => {
    test.beforeEach(async ({ request }) => {
        await resetMockState(request);
    });

    test("Master Produk HQ: catalog match prefill (W3-B3), validasi grosir (W3-B5), barcode EAN13 fallback, adjustment stok, dan unarchive", async ({
        page,
    }) => {
        await loginAs(page, "owner_admin");
        await page.goto("/admin/products", { waitUntil: "networkidle" });

        // 1. Catalog Match -> Manual Create preserves prefilled name (W3-B3)
        await page.locator("#btn-tambah-produk-master").click();
        await expect(page.getByText(/Tambah Produk \(Pencarian Katalog\)/i)).toBeVisible({
            timeout: 15000,
        });
        await page.locator("#catalog-match-search-input input").fill("Kopi Aren Botol");
        await page.locator("#catalog-match-btn-new-product").click();

        const formDialog = page.getByRole("dialog");
        await expect(formDialog.locator('input[name="nama"]')).toHaveValue("Kopi Aren Botol", {
            timeout: 15000,
        });

        // Fill barcode & selling price
        await formDialog.locator('input[name="barcode"]').fill("KOPI-AREN-01");
        await formDialog.locator("#form-product-harga-jual-box input").fill("25000");

        // Enable wholesale with invalid min_qty = 1 -> validation blocks submit (W3-B5)
        await formDialog.locator('#product-form-wholesale-section [role="switch"]').click();
        await formDialog.locator("#form-product-min-qty-grosir-box input").fill("1");
        await formDialog.locator("#form-product-harga-grosir-box input").fill("20000");
        await formDialog.locator("#btn-submit-product-form").click();
        await expect(page.getByText(/Minimal qty grosir harus minimal 2/i).first()).toBeVisible({
            timeout: 15000,
        });

        // Fix wholesale min_qty -> 5 and submit cleanly
        await formDialog.locator("#form-product-min-qty-grosir-box input").fill("5");
        await formDialog.locator("#btn-submit-product-form").click();
        await expect(page.getByText(/Produk berhasil ditambahkan/i).first()).toBeVisible({
            timeout: 15000,
        });
        await expect(page.getByText("Kopi Aren Botol").first()).toBeVisible();

        // Status column renders plain badge only (no clickable toggle button)
        const statusCell = page
            .locator("tr", { hasText: "Air Mineral Dus 600ml" })
            .locator("td")
            .nth(9);
        await expect(statusCell).toContainText("Aktif");
        await expect(statusCell.getByRole("button")).toHaveCount(0);

        // 2. Barcode preview EAN13 -> CODE128 fallback on alphanumeric barcode
        await page.locator("tr", { hasText: "Air Mineral Dus 600ml" }).locator('[data-action="edit"]').click();
        const editDialog = page.getByRole("dialog");
        await editDialog.getByRole("button", { name: "Barcode" }).click();
        await page.getByRole("button", { name: "EAN13" }).click();
        await expect(page.getByText(/Dialihkan ke CODE128/i)).toBeVisible({ timeout: 10000 });
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");

        // 3. Stock Adjustment (+10) on Air Mineral Dus 600ml (25 -> 35)
        await page.locator("tr", { hasText: "Air Mineral Dus 600ml" }).locator('[data-action="adjust-stock"]').click();
        const adjDialog = page.getByRole("dialog");
        await adjDialog.locator("input").first().fill("10");
        await adjDialog.getByRole("button", { name: /Simpan|Sesuaikan/i }).last().click();
        await expect(page.getByText(/berhasil disesuaikan/i).first()).toBeVisible({ timeout: 15000 });
        await expect(page.locator("tr", { hasText: "Air Mineral Dus 600ml" })).toContainText("35");

        // 4. Filter Archived & Unarchive prod-archived-1
        await page.locator("#filter-status-select button").first().click();
        await page.getByText("Dihapus / Diarsipkan", { exact: true }).click();
        await page.getByRole("button", { name: /Terapkan|Filter/i }).first().click();
        await expect(page.getByText("Produk Arsip Lama").first()).toBeVisible({ timeout: 15000 });
        await page.locator("tr", { hasText: "Produk Arsip Lama" }).locator('[data-action="unarchive"]').click();
        await page.getByRole("button", { name: "Aktifkan Kembali" }).click();
        await expect(page.getByText(/berhasil diaktifkan kembali/i).first()).toBeVisible({
            timeout: 15000,
        });
    });

    test("Katalog Global (/admin/catalog): duplikat produk & distribusi harga cabang terisolasi", async ({
        page,
    }) => {
        await submitLogin(page, "multi_admin");
        await expect(page.getByText("Kerja Di Mana Hari Ini?")).toBeVisible({ timeout: 30000 });
        await page.getByRole("button", { name: /Konfirmasi & Lanjutkan/i }).click();
        await page.waitForURL("**/admin**", { timeout: 60000, waitUntil: "commit" });

        await page.goto("/admin/catalog", { waitUntil: "networkidle" });
        await expect(page.getByText("Katalog Keseluruhan Produk")).toBeVisible({ timeout: 20000 });

        // Duplicate first product and ensure barcode is cleared
        const sampleCopyBtn = page.locator("#catalog-action-copy-btn-sample");
        await expect(sampleCopyBtn).toBeVisible({ timeout: 15000 });
        await sampleCopyBtn.click();
        const dupDialog = page.getByRole("dialog");
        await expect(dupDialog.locator('input[name="barcode"]')).toHaveValue("");
        await page.keyboard.press("Escape");

        // Distribute Air Mineral Dus 600ml with custom price Rp 55.000 to Miset Cabang Timur
        const targetRow = page.locator("tr", { hasText: "Air Mineral Dus 600ml" });
        await targetRow.locator("td").last().getByRole("button").last().click();
        await expect(page.getByText("Distribusi Produk ke Toko")).toBeVisible({ timeout: 15000 });

        const branchCard = page
            .locator("div.border.rounded-2xl", { hasText: "Miset Cabang Timur" })
            .first();
        const selectBranchBtn = branchCard.locator('button[title="Pilih toko"], button[title="Batalkan pilihan"]').first();
        if ((await selectBranchBtn.getAttribute("title")) === "Pilih toko") {
            await selectBranchBtn.click();
        }
        await branchCard.getByRole("button", { name: /Kustomisasi/i }).click();
        await branchCard.locator('input[type="text"]').first().fill("55000");

        await page.locator("#catalog-assign-btn-submit").click();
        await expect(page.getByText(/berhasil didistribusikan/i).first()).toBeVisible({
            timeout: 15000,
        });

        // Switch store to Miset Cabang Timur and verify isolated price Rp 55.000
        await page.locator("header").getByRole("button", { name: /Miset Konveksi/i }).click();
        await page.getByText("Miset Cabang Timur", { exact: true }).first().click();
        await page.goto("/admin/products", { waitUntil: "networkidle" });
        await expect(page.locator("tr", { hasText: "Air Mineral Dus 600ml" })).toContainText(
            "55.000",
            { timeout: 20000 }
        );
    });

    test("Kebijakan cabang & RBAC guard pada manajer cabang (W3-B2, W3-B4)", async ({
        page,
        request,
    }) => {
        await loginAs(page, "manager_branch");

        // Admin-only master pages blocked
        for (const restricted of [
            "/admin/catalog",
            "/admin/categories",
            "/admin/brands",
            "/admin/units",
        ]) {
            await page.goto(restricted, { waitUntil: "networkidle" });
            await expect(page.getByText(/hanya dapat diakses/i).first()).toBeVisible({
                timeout: 15000,
            });
        }

        // Default branch policy = all false -> buttons disabled & read-only edit
        await page.goto("/admin/products", { waitUntil: "networkidle" });
        await expect(page.locator("#btn-tambah-produk-master")).toBeDisabled();
        await expect(
            page
                .locator("tr", { hasText: "Air Mineral Dus 600ml" })
                .locator('[data-action="adjust-stock"]')
                .first()
        ).toBeDisabled();

        // Allow edit master data ONLY (edit price remains false) -> status-only submit succeeds (W3-B4)
        await setMockState(request, {
            storeUid: "store-2",
            settings: {
                branch_can_edit_master_data: "true",
                branch_can_edit_product_price: "false",
            },
        });
        await page.reload({ waitUntil: "networkidle" });
        await page.locator("tr", { hasText: "Air Mineral Dus 600ml" }).locator('[data-action="edit"]').click();
        const editDialog = page.getByRole("dialog");
        await expect(editDialog.getByText(/Harga Dikontrol Kebijakan Pusat/i)).toBeVisible({
            timeout: 15000,
        });
        await editDialog.getByRole("switch", { name: /Status Produk/i }).click();
        await editDialog.locator("#btn-submit-store-edit").click();
        await expect(page.getByText(/berhasil diperbarui/i).first()).toBeVisible({ timeout: 15000 });
    });

    test("CRUD Kategori, Brand, redirect /admin/catalog/units -> /admin/units, Supplier, dan Sales Supplier", async ({
        page,
    }) => {
        await loginAs(page, "owner_admin");

        // Categories
        await page.goto("/admin/categories", { waitUntil: "networkidle" });
        await page.getByRole("button", { name: /Tambah Kategori/i }).click();
        await page.locator('input[name="nama"]').fill("Snack Ringan");
        await expect(page.getByRole("dialog").locator('button[type="submit"]')).toHaveText("Simpan Kategori");
        await page.getByRole("dialog").locator('button[type="submit"]').click();
        await expect(page.getByText("Snack Ringan").first()).toBeVisible({ timeout: 15000 });

        // Brands
        await page.goto("/admin/brands", { waitUntil: "networkidle" });
        await page.getByRole("button", { name: /Tambah Brand/i }).click();
        await page.locator('input[name="nama"]').fill("Indofood");
        await expect(page.getByRole("dialog").locator('button[type="submit"]')).toHaveText("Simpan Brand");
        await page.getByRole("dialog").locator('button[type="submit"]').click();
        await expect(page.getByText("Indofood").first()).toBeVisible({ timeout: 15000 });

        // Units redirect check
        await page.goto("/admin/catalog/units", { waitUntil: "commit" });
        await page.waitForURL("**/admin/units**", { timeout: 30000, waitUntil: "commit" });
        await page.getByRole("button", { name: /Tambah Satuan/i }).click();
        await page.locator('input[name="nama"]').fill("Pack");
        await page.locator('input[name="simbol"]').fill("pck");
        await expect(page.getByRole("dialog").locator('button[type="submit"]')).toHaveText("Simpan Satuan");
        await page.getByRole("dialog").locator('button[type="submit"]').click();
        await expect(page.getByText("Pack").first()).toBeVisible({ timeout: 15000 });

        // Suppliers
        await page.goto("/admin/suppliers", { waitUntil: "networkidle" });
        await page.getByRole("button", { name: /Tambah Supplier/i }).click();
        await page.locator('input[name="nama"]').fill("PT Sumber Makmur");
        await page.locator('input[name="email"]').fill("order@makmur.test");
        await expect(page.getByRole("dialog").locator('button[type="submit"]')).toHaveText("Simpan Supplier");
        await page.getByRole("dialog").locator('button[type="submit"]').click();
        await expect(page.getByText("PT Sumber Makmur").first()).toBeVisible({ timeout: 15000 });

        // Supplier Sales
        await page.goto("/admin/sales", { waitUntil: "networkidle" });
        await expect(page.getByText("Andi Wijaya").first()).toBeVisible({ timeout: 15000 });
    });

    test("Master Member: tambah poin awal & adjust points (W3-B1) + responsivitas mobile 375x812", async ({
        page,
    }) => {
        await loginAs(page, "owner_admin");
        await page.goto("/admin/members", { waitUntil: "networkidle" });

        // Create member with initial points 25
        await page.locator("#btn-tambah-member").click();
        await page.locator('#form-member-nama input').fill("Rina Kartika");
        await page.locator('#form-member-poin input').fill("25");
        await page.locator("#btn-submit-member").click();
        await expect(page.getByText("Rina Kartika").first()).toBeVisible({ timeout: 15000 });

        // Adjust points +50 -> 75
        await page.locator("tr", { hasText: "Rina Kartika" }).locator(".table-action-adjust-points").click();
        await page.locator("#adjust-points-amount input").fill("50");
        await page.locator("#adjust-points-note input").fill("Bonus promo");
        await page.locator("#btn-submit-adjust-points").click();
        await expect(page.getByText(/Poin sekarang:\s*75/i).first()).toBeVisible({ timeout: 15000 });

        // Subtract > balance blocked
        await page.locator("tr", { hasText: "Rina Kartika" }).locator(".table-action-adjust-points").click();
        await page.locator("#adjust-points-type button").first().click();
        await page.getByText("Kurangi Poin", { exact: true }).click();
        await page.locator("#adjust-points-amount input").fill("200");
        await page.locator("#adjust-points-note input").fill("Refund berlebih");
        await page.locator("#btn-submit-adjust-points").click();
        await expect(page.getByText(/melebihi saldo poin/i).first()).toBeVisible({ timeout: 15000 });
        await page.keyboard.press("Escape");

        // Mobile 375x812 overflow checks
        await page.setViewportSize({ width: 375, height: 812 });
        for (const route of [
            "/admin/products",
            "/admin/catalog",
            "/admin/members",
            "/admin/suppliers",
            "/products",
        ]) {
            await page.goto(route, { waitUntil: "networkidle" });
            await assertNoHorizontalOverflow(page);
        }
    });
});
