import React from "react";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { useActiveStoreStore } from "@/stores/active-store-store";
import { useCheckoutStore } from "@/stores/checkout-store";
import { calculateItemSubtotal, getItemWholesaleBreakdown } from "../utils/cart-utils";

const apiPostMock = vi.fn();
const apiPatchMock = vi.fn();

vi.mock("@/shared/api/api-client", () => ({
    apiPost: (...args: unknown[]) => apiPostMock(...args),
    apiPatch: (...args: unknown[]) => apiPatchMock(...args),
    apiGetData: vi.fn(),
    apiGetList: vi.fn(),
}));

vi.mock("@/hooks/use-network-status", () => ({
    useNetworkStatus: () => true,
}));

vi.mock("@/features/checkout/services/catalog-sync-manager", () => ({
    CATALOG_SYNC_INTERVAL_MS: 30 * 60 * 1000,
    catalogSyncManager: {
        getProgress: () => ({
            isSyncing: false,
            page: 0,
            lastPage: 0,
            percent: 0,
            syncedItemsCount: 0,
            totalEstimate: 0,
            isIncremental: false,
            stage: "idle",
            message: "",
        }),
        subscribe: () => () => {},
        startSync: vi.fn().mockResolvedValue(true),
        cancelSync: vi.fn(),
    },
}));

vi.mock("sonner", () => ({
    toast: {
        success: vi.fn(),
        warning: vi.fn(),
        info: vi.fn(),
        error: vi.fn(),
    },
}));

import { useSyncEngine } from "../hooks/use-sync-engine";
import type { Member } from "@/features/master/members/types";

function makeWrapper() {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    return function Wrapper({ children }: { children: React.ReactNode }) {
        return React.createElement(QueryClientProvider, { client: qc }, children);
    };
}

describe("useSyncEngine & offline regression checks (W2-B1, W2-B2)", () => {
    beforeEach(async () => {
        apiPostMock.mockReset();
        apiPatchMock.mockReset();
        apiPostMock.mockResolvedValue({ status: "success", data: {} });
        useActiveStoreStore.getState().setActiveStore("store-sync-test");
        await Promise.all([
            db.offlineTransactions.clear(),
            db.offlineQueue.clear(),
            db.offlineDrawerActions.clear(),
            db.offlineDebtPayments.clear(),
            db.members.clear(),
        ]);
    });

    it("syncs offline drawer actions using /v1/cash-drawer/sessions/* endpoint (Regression W2-B1)", async () => {
        await db.offlineDrawerActions.bulkAdd([
            {
                session_uid: "shift-42",
                type: "cash_in",
                payload: { amount: 100000, note: "Tambah modal" },
                timestamp: "2026-12-30T08:00:00Z",
                status: "pending",
            },
            {
                session_uid: "shift-42",
                type: "cash_out",
                payload: { amount: 25000, note: "Beli lakban", expense_category_uid: null },
                timestamp: "2026-12-30T08:05:00Z",
                status: "pending",
            },
        ]);

        const { result } = renderHook(() => useSyncEngine(), { wrapper: makeWrapper() });

        await act(async () => {
            await result.current.triggerSync();
        });

        expect(apiPostMock).toHaveBeenCalledWith(
            "/v1/cash-drawer/sessions/shift-42/cash-in",
            { amount: 100000, note: "Tambah modal" }
        );
        expect(apiPostMock).toHaveBeenCalledWith(
            "/v1/cash-drawer/sessions/shift-42/cash-out",
            { amount: 25000, note: "Beli lakban", expense_category_uid: null }
        );
        expect(await db.offlineDrawerActions.count()).toBe(0);
    });

    it("syncs single offline transaction (success & failure) and clears active queue", async () => {
        await db.offlineTransactions.put({
            uid: "trx-ok",
            payload: { uid: "trx-ok", total: 210000 },
            receiptData: { uid: "OFFLINE-trx-ok", subtotal: 210000, total: 210000, diskon: 0, pajak: 0, metode_pembayaran: "cash", items: [] },
            status: "pending",
            timestamp: "2026-12-30T09:00:00Z",
        });
        await db.offlineQueue.add({
            uid: "trx-ok",
            payload: { uid: "trx-ok", total: 210000 },
            timestamp: "2026-12-30T09:00:00Z",
            status: "pending",
        });

        const { result } = renderHook(() => useSyncEngine(), { wrapper: makeWrapper() });

        let res = "failed";
        await act(async () => {
            res = await result.current.triggerSingleSync("trx-ok");
        });
        expect(res).toBe("success");
        expect((await db.offlineTransactions.get("trx-ok"))?.status).toBe("synced");
        expect(await db.offlineQueue.where("uid").equals("trx-ok").count()).toBe(0);

        // Failure case marks both history & queue as failed
        apiPostMock.mockRejectedValueOnce(new Error("Server timeout"));
        await db.offlineTransactions.put({
            uid: "trx-fail",
            payload: { uid: "trx-fail" },
            receiptData: { uid: "OFFLINE-trx-fail", subtotal: 10000, total: 10000, diskon: 0, pajak: 0, metode_pembayaran: "cash", items: [] },
            status: "pending",
            timestamp: "2026-12-30T09:10:00Z",
        });
        await db.offlineQueue.add({
            uid: "trx-fail",
            payload: { uid: "trx-fail" },
            timestamp: "2026-12-30T09:10:00Z",
            status: "pending",
        });

        await act(async () => {
            res = await result.current.triggerSingleSync("trx-fail");
        });
        expect(res).toBe("failed");
        const failed = await db.offlineTransactions.get("trx-fail");
        expect(failed?.status).toBe("failed");
        expect(failed?.errorMessage).toBe("Server timeout");
    });

    it("syncs offline debt payment with YYYY-MM-DD tanggal_bayar and updates selected member", async () => {
        const updatedMember: Member = {
            uid: "mem-1",
            kode: "MBR-001",
            nama: "Budi",
            hutang: 20000,
            poin: 10,
            status: "active",
        } as Member;
        useCheckoutStore.getState().setSelectedMember({ ...updatedMember, hutang: 50000 });
        apiPatchMock.mockResolvedValueOnce({
            data: { member: updatedMember, payment: { uid: "dp-1" } },
        });

        await db.offlineDebtPayments.put({
            uid: "dp-1",
            member_uid: "mem-1",
            member_nama: "Budi",
            payload: { amount: 30000, tanggal_bayar: "2026-12-30T10:15:00+07:00" },
            status: "pending",
            timestamp: "2026-12-30T10:15:00Z",
            amount: 30000,
            metode_pembayaran: "cash",
        });

        const { result } = renderHook(() => useSyncEngine(), { wrapper: makeWrapper() });

        let res = "failed";
        await act(async () => {
            res = await result.current.triggerSingleDebtPaymentSync("dp-1");
        });
        expect(res).toBe("success");
        expect(apiPatchMock).toHaveBeenCalledWith(
            "/v1/members/pay-debt/mem-1",
            expect.objectContaining({ uid: "dp-1", tanggal_bayar: "2026-12-30", amount: 30000 })
        );
        expect(useCheckoutStore.getState().selectedMember?.hutang).toBe(20000);
        expect((await db.offlineDebtPayments.get("dp-1"))?.status).toBe("synced");
    });

    it("computes wholesale offline subtotal & savings consistently with cart-utils (Regression W2-B2)", () => {
        const cartList = [
            {
                product_uid: "pos-grosir-1",
                name: "Air Mineral Dus 600ml",
                price: 50000,
                qty: 5,
                stock: 25,
                barcode: "POS-GRS-01",
                is_jasa: false,
                is_grosir: true,
                harga_grosir: 42000,
                min_qty_grosir: 5,
            },
        ];
        const regularSubtotal = cartList.reduce((acc, item) => acc + calculateItemSubtotal(item), 0);
        const wholesaleDiscount = cartList.reduce(
            (acc, item) => acc + getItemWholesaleBreakdown(item).totalSavings,
            0
        );
        expect(regularSubtotal).toBe(210000);
        expect(wholesaleDiscount).toBe(40000);
    });
});
