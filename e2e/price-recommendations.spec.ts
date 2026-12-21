import { expect, test, type Page, type Request } from "@playwright/test";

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

test.describe("Rekomendasi Harga Jual & Pemetaan Biaya Harga — E2E", () => {
    test.beforeAll(async ({ request }) => {
        try {
            await request.get("http://localhost:3100/login", { timeout: 30000 });
        } catch {
            // ignore warmup timeout
        }
        try {
            await request.get("http://localhost:3100/api/proxy/v1/license/status", {
                timeout: 30000,
            });
        } catch {
            // ignore warmup timeout
        }
    });

    test.beforeEach(async ({ request }) => {
        await request.post("http://127.0.0.1:18085/__reset");
    });

    test("sidebar hanya menampilkan 2 menu baru di bawah Manufaktur dan papan Pemetaan Biaya menyimpan otomatis", async ({
        page,
    }) => {
        await loginAs(page, "owner_admin");
        await page.goto("/admin/manufacturing/cost-mappings");

        // Sidebar checks
        await expect(page.getByRole("link", { name: "Produksi" })).toBeVisible();
        await expect(page.getByRole("link", { name: "Rekomendasi Harga" })).toBeVisible();
        await expect(page.getByRole("link", { name: "Pemetaan Biaya Harga" })).toBeVisible();
        await expect(page.getByRole("link", { name: "Produk BOM" })).toHaveCount(0);
        await expect(page.getByRole("link", { name: "Tren Biaya & Harga" })).toHaveCount(0);

        // Zero SQL jargon check & anti-double-counting guidance visible on hover tooltip
        const antiDoubleTooltip = page.getByTestId("anti-double-count-tooltip");
        await expect(antiDoubleTooltip).toBeVisible();
        await antiDoubleTooltip.hover();
        await expect(
            page.getByRole("tooltip").getByText(/Bahan baku stok gudang sudah dihitung otomatis/i),
        ).toBeVisible();
        await expect(page.getByText("direct_batch_cost")).toHaveCount(0);
        await expect(page.getByText("product_price_recommendations")).toHaveCount(0);

        // Move "Listrik Bulanan" into "Biaya Operasional Bulanan" via accessible quick-move menu
        const unassignedZone = page.getByTestId("dropzone-unassigned");
        await expect(unassignedZone.getByText("Listrik Bulanan")).toBeVisible();

        await page.getByTestId("move-chip-cat-listrik").click();
        await page.getByRole("menuitem", { name: "Biaya Operasional Bulanan" }).click();

        // Auto-saved into monthly_overhead layer and prompt to recalculate appears
        const overheadZone = page.getByTestId("dropzone-monthly_overhead");
        await expect(overheadZone.getByText("Listrik Bulanan")).toBeVisible();
        await expect(
            page.getByText(/Pemetaan biaya baru saja diperbarui/i),
        ).toBeVisible();

        // Persists across reload
        await page.reload({ waitUntil: "networkidle" });
        await expect(
            page.getByTestId("dropzone-monthly_overhead").getByText("Listrik Bulanan"),
        ).toBeVisible();
    });

    test("Radar -> Hitung Massal -> Detail Produk (evaluasi 90 hari, harga final kustom & Tab Tren/Riwayat)", async ({
        page,
    }) => {
        test.setTimeout(300000);
        await loginAs(page, "owner_admin");

        const requestedUrls: string[] = [];
        page.on("request", (req) => {
            if (req.url().includes("/api/proxy/v1/price-recommendations")) {
                requestedUrls.push(req.url());
            }
        });

        await page.goto("/admin/manufacturing/price-recommendations");

        await expect(
            page.getByRole("heading", { name: "Radar Rekomendasi Harga" }),
        ).toBeVisible();
        await expect(page.getByText("Kaos Combed 24s Maroon — M")).toBeVisible();

        // Confirm Radar uses /summary + paginated /price-recommendations without fetching /cost-mappings
        expect(requestedUrls.some((u) => u.includes("/price-recommendations/summary"))).toBe(true);
        expect(requestedUrls.some((u) => u.includes("page=1") && u.includes("per_page=15"))).toBe(true);
        expect(requestedUrls.some((u) => u.includes("/price-recommendations/cost-mappings"))).toBe(false);

        // Filter "Perlu Naik"
        await page.getByRole("button", { name: /^Perlu Naik\b/i }).click();
        await expect(page.getByText("Kaos Combed 24s Maroon — M")).toBeVisible();

        // Open Hitung Ulang Massal modal
        await page.getByRole("button", { name: /Hitung Ulang Massal/i }).click();
        await expect(
            page.getByRole("heading", { name: /Hitung Ulang Rekomendasi Harga Massal/i }),
        ).toBeVisible();
        await page.getByRole("button", { name: "Hitung Ulang Semua Produk" }).click();
        await expect(page.getByText(/Berhasil menghitung ulang 2 produk/i)).toBeVisible();

        // Navigate to Kaos Combed 24s Maroon — M detail via DataTable built-in view button
        await page
            .locator("tr", { hasText: "Kaos Combed 24s Maroon — M" })
            .locator('button[data-action="view"]')
            .click();

        await page.waitForURL("**/admin/manufacturing/price-recommendations/kaos-m", {
            timeout: 120000,
            waitUntil: "commit",
        });

        await expect(
            page.getByRole("heading", { name: /Kalkulasi & Simulasi Harga Produk/i }),
        ).toBeVisible();

        // Switching to "Ikuti Margin Master" must POST /calculate and NOT refetch GET /price-recommendation
        const detailRequestsAfterSwitch: string[] = [];
        const onDetailReq = (req: Request) => {
            const url = req.url();
            if (url.includes("/api/proxy/v1/products/kaos-m/price-recommendation")) {
                detailRequestsAfterSwitch.push(`${req.method()} ${url}`);
            }
        };
        page.on("request", onDetailReq);
        await page.getByRole("button", { name: /Ikuti Margin Master/i }).click();
        await expect(page.getByTestId("apply-final-price-btn")).toContainText(/64\.000/);
        await page.waitForTimeout(500);
        page.off("request", onDetailReq);

        expect(
            detailRequestsAfterSwitch.some(
                (r) =>
                    r.startsWith("POST ") &&
                    r.includes("/price-recommendation/calculate"),
            ),
        ).toBe(true);
        expect(
            detailRequestsAfterSwitch.some(
                (r) =>
                    r.startsWith("GET ") &&
                    r.endsWith("/products/kaos-m/price-recommendation"),
            ),
        ).toBe(false);

        // Trigger abnormal_overhead_spike 90-day CTA
        const spikeBanner = page.getByTestId("pricing-warning-abnormal_overhead_spike");
        await expect(spikeBanner).toBeVisible();
        await spikeBanner.getByRole("button", { name: "Gunakan Evaluasi 90 Hari" }).click();
        await expect(page.getByText(/berhasil dihitung ulang/i).first()).toBeVisible();
        await expect(spikeBanner).toHaveCount(0);

        // Type custom final price 52000 & verify live margin preview updates
        const priceInput = page.getByTestId("final-selling-price-input");
        await priceInput.fill("52000");
        await expect(page.getByTestId("live-net-margin-preview")).toContainText("%");

        // Apply Final Price
        await page.getByTestId("apply-final-price-btn").click();
        await page.getByRole("button", { name: "Ya, Simpan Harga Final" }).click();
        await expect(page.getByText(/berhasil diterapkan/i)).toBeVisible();

        // Switch to Tren & Riwayat tab and verify chart + logs
        await page.getByTestId("tab-trend-history").click();
        await expect(
            page.getByRole("heading", { name: /Grafik Pergeseran Full Cost vs Harga Jual/i }),
        ).toBeVisible();
        await expect(page.getByText("Rekomendasi Harga").first()).toBeVisible();
        await expect(page.getByText("Penetapan harga rekomendasi kantor")).toBeVisible();
    });

    test("RBAC read-only guard untuk operator tanpa manage_products dan responsivitas mobile 375px", async ({
        page,
    }) => {
        await loginAs(page, "operator_prod");
        await page.goto("/admin/manufacturing/price-recommendations/kaos-m");

        // Apply button is hidden/locked for operator_prod without manage_products
        await expect(page.getByTestId("apply-final-price-btn")).toHaveCount(0);
        await expect(
            page.getByText(/Hanya pengguna dengan izin kelola produk/i),
        ).toBeVisible();

        // Mobile viewport overflow check (375px)
        await page.setViewportSize({ width: 375, height: 812 });
        const hasOverflowDetail = await page.evaluate(
            () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(hasOverflowDetail).toBe(false);

        await page.goto("/admin/manufacturing/price-recommendations");
        await expect(
            page.getByRole("heading", { name: "Radar Rekomendasi Harga" }),
        ).toBeVisible();
        const hasOverflowRadar = await page.evaluate(
            () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(hasOverflowRadar).toBe(false);

        await page.goto("/admin/manufacturing/cost-mappings");
        await expect(
            page.getByRole("heading", { name: "Pemetaan Biaya Harga" }),
        ).toBeVisible();
        const hasOverflowMapping = await page.evaluate(
            () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(hasOverflowMapping).toBe(false);
    });
});
