import { expect, test, type Page } from "@playwright/test";

async function loginAs(page: Page, username: string) {
    await page.goto("/login", { waitUntil: "networkidle" });
    const submitBtn = page.locator('button[type="submit"]');
    await expect(submitBtn).toBeEnabled({ timeout: 30000 });
    const usernameInput = page.locator('input[name="username"]');
    await usernameInput.fill(username);
    await page.locator('input[name="password"]').fill("password123");
    await expect(usernameInput).toHaveValue(username);
    await submitBtn.click();
    await page.waitForURL("**/admin**", { timeout: 90000, waitUntil: "commit" });
}

test.describe("Catat Produksi Aktual — E2E", () => {
    test.beforeAll(async ({ request }) => {
        // Warm up Next.js dev routes once so cold compilation does not consume test timeouts
        await Promise.allSettled([
            request.get("http://localhost:3100/login"),
            request.get("http://localhost:3100/admin"),
            request.get("http://localhost:3100/admin/manufacturing/production"),
            request.get("http://localhost:3100/admin/manufacturing/production/new"),
            request.get("http://localhost:3100/admin/manufacturing/production/prd-uid-1"),
            request.get("http://localhost:3100/admin/purchase/receiving/new"),
            request.get("http://localhost:3100/api/proxy/v1/license/status"),
        ]);
    });

    test.beforeEach(async ({ request }) => {
        await request.post("http://127.0.0.1:18085/__reset");
    });

    test("admin menyembunyikan menu BOM di sidebar, mencatat batch penuh dengan Reject & Potong Kas, lalu masuk ke halaman Batch Tersimpan & Salin Batch", async ({
        page,
    }) => {
        await loginAs(page, "owner_admin");
        await page.goto("/admin/manufacturing/production");

        // 1. Cek Sidebar Manufaktur menyembunyikan Produk BOM & Tipe Komponen BOM
        await expect(page.getByText("Manufaktur")).toBeVisible();
        await expect(page.getByRole("link", { name: "Produksi" })).toBeVisible();
        await expect(page.getByRole("link", { name: "Produk BOM" })).toHaveCount(0);
        await expect(page.getByRole("link", { name: "Tipe Komponen BOM" })).toHaveCount(0);

        // 2. Buka halaman Catat Produksi Aktual
        await page.getByRole("button", { name: /Catat Produksi Baru/i }).click();
        await page.waitForURL("**/admin/manufacturing/production/new", { timeout: 60000, waitUntil: "commit" });
        await expect(page.getByRole("heading", { name: "Catat Produksi Aktual" })).toBeVisible();

        // 3. Tambah Barang Jadi via modal Tambah Banyak SKU (tanpa filter BOM)
        await page.getByRole("button", { name: /Tambah Banyak SKU/i }).click();
        await page.getByPlaceholder(/Ketik minimal 2 huruf/i).fill("Maroon");
        await expect(page.getByText("Kaos Combed 24s Maroon — M")).toBeVisible();
        await page.getByRole("button", { name: "Pilih Semua" }).click();
        await page.getByRole("button", { name: /Tambahkan \(2 SKU\)/i }).click();

        // Isi bagus & reject pada kedua baris output
        const bagusInputs = page.locator('input[id^="outputs."][id$=".kuantitas"]');
        const rejectInputs = page.locator('input[id^="outputs."][id$=".reject_kuantitas"]');
        await bagusInputs.nth(0).fill("50");
        await rejectInputs.nth(0).fill("2");
        await bagusInputs.nth(1).fill("50");
        await rejectInputs.nth(1).fill("2");

        // 4. Tambah Bahan Baku (Kain Combed 24s Maroon Tua)
        const materialSearch = page.getByPlaceholder(/Tambah Bahan Baku/i);
        await materialSearch.fill("Combed");
        await expect(page.getByText("Kain Combed 24s Maroon Tua")).toBeVisible();
        await page.getByText("Kain Combed 24s Maroon Tua").first().click();

        const matQtyInput = page.locator('input[id="materials.0.kuantitas"]');
        await matQtyInput.fill("22");
        await page.locator('input[name="materials.0.keterangan"]').fill("Pakai 22 kg roll utama");

        // 5. Card 3: Tambah Biaya Sablon (Per Baju) dan pastikan register cash account terfilter
        await page.getByRole("button", { name: /Tambah Biaya/i }).click();
        await expect(page.getByText(/Sumber Kas \/ Bank/i)).toBeVisible();

        // Pilih Sumber Kas (hanya Kas Utama, tidak boleh ada Laci Kasir POS)
        await page.getByRole("button", { name: /Pilih Kas Utama \/ Bank/i }).click();
        await expect(page.getByText("Laci Kasir POS")).toHaveCount(0);
        await page.getByText(/Kas Utama \(Saldo/i).first().click();

        // Pilih Kategori Biaya Sablon
        await page.getByRole("button", { name: /Pilih kategori/i }).click();
        await page.getByText("Biaya Sablon").first().click();

        // Isi Tarif Per Barang Jadi 4500 (total qty kotor = 104 => Rp 468.000)
        await page.locator('input[name="additional_costs.0.tarif"]').fill("4500");
        await expect(page.getByText("× 104 unit")).toBeVisible();
        await expect(page.getByText("Rp 468.000").first()).toBeVisible();

        // Pastikan HPP Bahan tetap murni bahan baku (22 * 118.000 / 104 = Rp 24.962)
        await expect(page.getByText("Rp 24.962").first()).toBeVisible();

        // 6. Simpan & Selesai -> masuk ke halaman Batch Tersimpan
        await page.getByRole("button", { name: /Simpan & Selesai/i }).click();
        await page.getByRole("button", { name: /Ya, Simpan & Selesai/i }).click();
        await page.waitForURL("**/admin/manufacturing/production/prd-uid-*", { timeout: 60000, waitUntil: "commit" });

        await expect(page.getByText(/Batch Tersimpan · PRD-/)).toBeVisible();
        await expect(page.getByText("EXP-20261217-01")).toBeVisible();
        await expect(page.getByText("5-6500").first()).toBeVisible();

        // 7. Klik Salin untuk Batch Berikutnya
        await page.getByRole("button", { name: /Salin untuk Batch Berikutnya/i }).click();
        await page.waitForURL("**/admin/manufacturing/production/new?copyFrom=*", { timeout: 60000, waitUntil: "commit" });
        await expect(page.getByText(/Salinan PRD-/)).toBeVisible();
    });

    test("operator produksi tanpa izin kas/expense tidak melihat Card 3 dan tetap bisa simpan selesai", async ({
        page,
    }) => {
        await loginAs(page, "operator_prod");
        await page.goto("/admin/manufacturing/production/new");

        // Card 3 tidak boleh muncul
        await expect(page.getByText(/Pengeluaran Langsung Batch/i)).toHaveCount(0);

        // Tambah barang jadi & bahan baku lalu selesaikan
        await page.getByPlaceholder(/Cari \/ tambah produk jadi/i).fill("SKU-MRN-M");
        await page.getByText("Kaos Combed 24s Maroon — M").first().click();

        await page.getByPlaceholder(/Tambah Bahan Baku/i).fill("MAT-KAIN-24S");
        await page.getByText("Kain Combed 24s Maroon Tua").first().click();

        await page.getByRole("button", { name: /Simpan & Selesai/i }).click();
        await page.getByRole("button", { name: /Ya, Simpan & Selesai/i }).click();
        await page.waitForURL("**/admin/manufacturing/production/prd-uid-*", { timeout: 60000, waitUntil: "commit" });
        await expect(page.getByText(/Batch Tersimpan · PRD-/)).toBeVisible();
    });

    test("stok bahan baku kurang memicu draft & redirect ke Penerimaan Barang dengan ?returnTo= serta responsif mobile 375px", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 375, height: 812 });
        await loginAs(page, "owner_admin");
        await page.goto("/admin/manufacturing/production/new");

        // Cek tidak ada overflow horizontal di 375px
        const hasOverflow = await page.evaluate(
            () => document.documentElement.scrollWidth > window.innerWidth + 2,
        );
        expect(hasOverflow).toBe(false);

        await page.getByPlaceholder(/Cari \/ tambah produk jadi/i).fill("SKU-MRN-M");
        await page.getByText("Kaos Combed 24s Maroon — M").first().click();

        await page.getByPlaceholder(/Tambah Bahan Baku/i).fill("MAT-RIB-24S");
        await page.getByText("Rib 24s Maroon Tua").first().click();

        // Stok Rib 1 kg, pakai 3 kg -> stok kurang
        await page.locator('input[id="materials.0.kuantitas"]').fill("3");
        await expect(page.getByText(/Stok kurang \(tersedia 1 kg\)/i)).toBeVisible();

        await page.getByRole("button", { name: /Simpan Draft & Terima Stok/i }).click();
        await page.waitForURL("**/admin/purchase/receiving/new?returnTo=*", { timeout: 60000, waitUntil: "commit" });
        await expect(page.getByRole("button", { name: /Kembali ke Produksi/i })).toBeVisible();
    });
});
