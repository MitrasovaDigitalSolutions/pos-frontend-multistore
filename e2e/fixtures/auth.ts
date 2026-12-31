import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const MOCK_API_BASE = "http://127.0.0.1:18085";

export interface MockStatePatch {
    licenseStatus?: Record<string, unknown>;
    licenseNetworkFail?: boolean;
    settings?: Record<string, string | number | boolean>;
    storeUid?: string;
    storesList?: Record<string, unknown>[];
    usersList?: Record<string, unknown>[];
    members?: Record<string, unknown>[];
    cashDrawerSessions?: Record<string, unknown>[];
    activeDrawerSessionUid?: string | null;
    transactions?: Record<string, unknown>[];
}

export async function resetMockState(request: APIRequestContext): Promise<void> {
    await request.post(`${MOCK_API_BASE}/__reset`);
}

export async function setMockState(
    request: APIRequestContext,
    patch: MockStatePatch,
): Promise<void> {
    const res = await request.post(`${MOCK_API_BASE}/__set-state`, {
        data: patch,
    });
    expect(res.ok()).toBe(true);
}

export async function submitLogin(
    page: Page,
    username: string,
    password = "password123",
): Promise<void> {
    await page.goto("/login", { waitUntil: "networkidle" });
    const submitBtn = page.locator('button[type="submit"]');
    await expect(submitBtn).toBeEnabled({ timeout: 30000 });
    const usernameInput = page.locator('input[name="username"]');
    await usernameInput.fill(username);
    await page.locator('input[name="password"]').fill(password);
    await expect(usernameInput).toHaveValue(username);
    await submitBtn.click();
}

export async function loginAs(
    page: Page,
    username: string,
    options?: { password?: string; waitForUrl?: string },
): Promise<void> {
    await submitLogin(page, username, options?.password ?? "password123");
    await page.waitForURL(options?.waitForUrl ?? "**/admin**", {
        timeout: 90000,
        waitUntil: "commit",
    });
}

export async function assertNoHorizontalOverflow(
    page: Page,
    tolerance = 2,
): Promise<void> {
    const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + tolerance);
}

/**
 * Intercepts the local Print Service health check on port 62000 so
 * `PrinterPermissionGate` allows rendering `/checkout` in headless Chromium.
 */
export async function mockPrinterServiceReady(page: Page): Promise<void> {
    await page.route("**/localhost:62000/health", async (route) => {
        await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ ok: true }),
        });
    });
    await page.route("**/127.0.0.1:62000/health", async (route) => {
        await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ ok: true }),
        });
    });
}

export async function selectProductViaBarcode(
    page: Page,
    query: string,
    expectedName: string,
): Promise<void> {
    const input = page.locator("#barcode-input input").first();
    await expect(input).toBeVisible({ timeout: 20000 });
    await input.fill(query);
    const item = page
        .locator("#barcode-input [data-index]")
        .filter({ hasText: expectedName })
        .first();
    await expect(item).toBeVisible({ timeout: 20000 });
    await item.click();
}
