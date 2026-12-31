import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from "axios";

const signOutMock = vi.fn().mockResolvedValue(undefined);
const toastErrorMock = vi.fn();

vi.mock("next-auth/react", () => ({
    signOut: (...args: unknown[]) => signOutMock(...args),
}));

vi.mock("sonner", () => ({
    toast: {
        error: (...args: unknown[]) => toastErrorMock(...args),
    },
}));

import { apiClient } from "../axios";
import { useActiveStoreStore } from "@/stores/active-store-store";
import { ApiError, NetworkError } from "@/shared/errors/api-error";

describe("apiClient interceptors & X-Store-UID isolation", () => {
    const originalAdapter = apiClient.defaults.adapter;

    beforeEach(() => {
        signOutMock.mockClear();
        toastErrorMock.mockClear();
        useActiveStoreStore.getState().setActiveStore("store-123");
    });

    afterEach(() => {
        apiClient.defaults.adapter = originalAdapter;
    });

    it("injects X-Correlation-ID and X-Store-UID on store-scoped endpoints", async () => {
        let capturedHeaders: AxiosHeaders | undefined;
        apiClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
            capturedHeaders = config.headers;
            return {
                data: { ok: true },
                status: 200,
                statusText: "OK",
                headers: {},
                config,
            };
        };

        await apiClient.get("/v1/products");
        expect(capturedHeaders?.get("X-Correlation-ID")).toMatch(/^pos-\d+-/);
        expect(capturedHeaders?.get("X-Store-UID")).toBe("store-123");
    });

    it("strips X-Store-UID on all 7 GLOBAL_API_PATTERNS and auth endpoints", async () => {
        const globalUrls = [
            "/v1/chart-of-accounts",
            "/v1/coa-mappings",
            "/v1/coa-counterpart-mappings",
            "/v1/parent-categories",
            "/v1/asset-categories",
            "/v1/users",
            "/v1/stores",
            "/v1/auth/login",
            "/v1/auth/me",
        ];

        for (const url of globalUrls) {
            let captured: unknown = "unset";
            apiClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
                captured = config.headers.get("X-Store-UID");
                return {
                    data: { ok: true },
                    status: 200,
                    statusText: "OK",
                    headers: {},
                    config,
                };
            };

            await apiClient.get(url);
            expect(captured).toBeUndefined();
        }
    });

    it("strips explicit X-Store-UID: 'none' or '' and deletes Content-Type for FormData", async () => {
        let capturedStore: unknown = "unset";
        let capturedContentType: unknown = "unset";
        apiClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
            capturedStore = config.headers.get("X-Store-UID");
            capturedContentType = config.headers.get("Content-Type");
            return {
                data: { ok: true },
                status: 200,
                statusText: "OK",
                headers: {},
                config,
            };
        };

        await apiClient.post("/v1/products", new FormData(), {
            headers: { "X-Store-UID": "none" },
        });
        expect(capturedStore).toBeUndefined();
        // Axios must NOT keep the default "application/json" Content-Type for FormData payloads.
        expect(capturedContentType).not.toBe("application/json");

        await apiClient.get("/v1/transactions", {
            headers: { "X-Store-UID": "" },
        });
        expect(capturedStore).toBeUndefined();
    });

    it("rejects with NetworkError when response is absent", async () => {
        apiClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
            throw new AxiosError("Network Error", "ERR_NETWORK", config);
        };

        await expect(apiClient.get("/v1/products")).rejects.toBeInstanceOf(NetworkError);
    });

    it("shows toast.error on 403 and rejects with ApiError including field errors", async () => {
        apiClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
            throw new AxiosError("Forbidden", "ERR_BAD_REQUEST", config, undefined, {
                status: 403,
                statusText: "Forbidden",
                headers: {},
                config,
                data: {
                    message: "Kebijakan cabang melarang aksi ini.",
                    errors: { field: ["Tidak diizinkan"] },
                },
            });
        };

        try {
            await apiClient.post("/v1/products", {});
            expect.unreachable("Should have thrown");
        } catch (err) {
            expect(err).toBeInstanceOf(ApiError);
            const apiErr = err as ApiError;
            expect(apiErr.statusCode).toBe(403);
            expect(apiErr.isForbidden).toBe(true);
            expect(apiErr.message).toBe("Kebijakan cabang melarang aksi ini.");
            expect(apiErr.errors).toEqual({ field: ["Tidak diizinkan"] });
            expect(toastErrorMock).toHaveBeenCalledWith(
                "Kebijakan cabang melarang aksi ini.",
                { id: "Kebijakan cabang melarang aksi ini." }
            );
        }
    });

    it("clears activeStoreUid and calls signOut once across concurrent 401 responses", async () => {
        apiClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
            throw new AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, undefined, {
                status: 401,
                statusText: "Unauthorized",
                headers: {},
                config,
                data: { message: "Token expired" },
            });
        };

        const results = await Promise.allSettled([
            apiClient.get("/v1/products"),
            apiClient.get("/v1/transactions"),
        ]);

        expect(results[0].status).toBe("rejected");
        expect(results[1].status).toBe("rejected");
        expect(useActiveStoreStore.getState().activeStoreUid).toBeNull();
        expect(signOutMock).toHaveBeenCalledTimes(1);
        expect(signOutMock).toHaveBeenCalledWith({ callbackUrl: "/login" });
    });
});
