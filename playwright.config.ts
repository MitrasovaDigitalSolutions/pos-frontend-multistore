import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
    testDir: "./e2e",
    fullyParallel: false,
    workers: 1,
    timeout: 180000,
    expect: {
        timeout: 25000,
    },
    reporter: [["list"]],
    use: {
        baseURL: "http://localhost:3100",
        trace: "on-first-retry",
    },
    projects: [
        {
            name: "chromium",
            use: { ...devices["Desktop Chrome"] },
        },
    ],
    webServer: [
        {
            command: "node e2e/mock-api-server.mjs",
            url: "http://127.0.0.1:18085/health",
            reuseExistingServer: false,
            timeout: 30000,
        },
        {
            command: "node ./node_modules/next/dist/bin/next dev --webpack --port 3100",
            url: "http://localhost:3100/login",
            reuseExistingServer: false,
            timeout: 240000,
            env: {
                NEXT_DIST_DIR: ".next-e2e",
                API_URL: "http://127.0.0.1:18085",
                NEXT_PUBLIC_API_URL: "http://127.0.0.1:18085",
                NEXTAUTH_URL: "http://localhost:3100",
                NEXTAUTH_SECRET: "e2e-playwright-secret-key-32-chars",
                AUTH_SECRET: "e2e-playwright-secret-key-32-chars",
                LICENSE_PROXY_CACHE_TTL_MS: "0",
            },
        },
    ],
});
