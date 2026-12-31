import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    mockPush,
    mockApiGet,
    mockApiGetData,
    mockApiGetList,
    mockApiPost,
    mockApiPut,
    mockSettingsState,
    mockSession,
} = vi.hoisted(() => ({
    mockPush: vi.fn(),
    mockApiGet: vi.fn(),
    mockApiGetData: vi.fn(),
    mockApiGetList: vi.fn(),
    mockApiPost: vi.fn(),
    mockApiPut: vi.fn(),
    mockSettingsState: {
        settings: {} as Record<string, string>,
        getSetting: vi.fn((key: string, fallback = "") => mockSettingsState.settings[key] ?? fallback),
    },
    mockSession: {
        data: {
            user: {
                uid: "u-1",
                name: "Manajer Cabang",
                roles: ["manajer_toko"],
                permissions: ["view_purchase", "manage_purchase"],
                store_uid: "store-2",
                stores: [{ uid: "store-2", nama: "Cabang Timur", is_central: false }],
            },
        },
        status: "authenticated" as const,
    },
}));

vi.mock("next-auth/react", () => ({
    useSession: () => mockSession,
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: mockPush, replace: vi.fn(), back: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/hooks/use-app-router", () => ({
    useAppRouter: () => ({ push: mockPush, replace: vi.fn(), back: vi.fn() }),
}));

vi.mock("@/stores/settings-store", () => ({
    useSettingsStore: Object.assign(
        (selector?: (s: typeof mockSettingsState) => unknown) =>
            selector ? selector(mockSettingsState) : mockSettingsState,
        { getState: () => mockSettingsState },
    ),
}));

vi.mock("@/stores/active-store-store", () => ({
    useActiveStoreStore: Object.assign(
        (selector?: (s: { activeStoreUid: string }) => unknown) => {
            const state = { activeStoreUid: "store-2" };
            return selector ? selector(state) : state;
        },
        { getState: () => ({ activeStoreUid: "store-2" }) },
    ),
}));

vi.mock("@/shared/api/api-client", () => ({
    apiGet: (...args: unknown[]) => mockApiGet(...args),
    apiGetData: (...args: unknown[]) => mockApiGetData(...args),
    apiGetList: (...args: unknown[]) => mockApiGetList(...args),
    apiPost: (...args: unknown[]) => mockApiPost(...args),
    apiPut: (...args: unknown[]) => mockApiPut(...args),
    apiPatch: vi.fn(),
    apiDelete: vi.fn(),
}));

import { usePaymentSummary } from "../api/purchase-api";
import { POItemsPage } from "../components/purchase-order/po-items-page";
import { ReceivingItemsPage } from "../components/receiving/receiving-items-page";
import { useReceivingFinalizer } from "../hooks/use-receiving-finalizer";
import type { ReceivingHeaderInput } from "../schemas/receiving-schema";
import type { PurchaseItemLocal, Receiving } from "../types";

function createWrapper() {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    return function Wrapper({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    };
}

describe("Wave 4 — Purchasing Policy, Summary Unwrap & Finalizer Regression", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockSettingsState.settings = { branch_can_direct_purchase: "false" };
        mockSettingsState.getSetting.mockImplementation(
            (key: string, fallback = "") => mockSettingsState.settings[key] ?? fallback,
        );
    });

    it("W4-B5: POItemsPage blocks direct URL /new when branch_can_direct_purchase is false", () => {
        render(<POItemsPage poId="new" />, { wrapper: createWrapper() });
        expect(screen.getByText("Pembelian Langsung Dinonaktifkan")).toBeInTheDocument();
    });

    it("W4-B5: ReceivingItemsPage blocks direct URL /new when branch_can_direct_purchase is false", () => {
        render(<ReceivingItemsPage receivingId="new" />, { wrapper: createWrapper() });
        expect(screen.getByText("Pembelian Langsung Dinonaktifkan")).toBeInTheDocument();
    });

    it("W4-B3: usePaymentSummary unwraps both enveloped ApiResponse and flat summary responses", async () => {
        mockApiGet.mockResolvedValueOnce({
            status: "success",
            data: {
                receiving_uid: "rec-1",
                nomor_penerimaan: "RCV-001",
                total_faktur: 350000,
                total_dibayar: 100000,
                sisa_hutang: 250000,
                status_pembayaran: "partial",
                payments: [],
            },
        });

        const { result } = renderHook(() => usePaymentSummary("rec-1"), {
            wrapper: createWrapper(),
        });

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data?.sisa_hutang).toBe(250000);

        mockApiGet.mockResolvedValueOnce({
            receiving_uid: "rec-2",
            nomor_penerimaan: "RCV-002",
            total_faktur: 500000,
            total_dibayar: 0,
            sisa_hutang: 500000,
            status_pembayaran: "unpaid",
            payments: [],
        });

        const flat = renderHook(() => usePaymentSummary("rec-2"), {
            wrapper: createWrapper(),
        });

        await waitFor(() => expect(flat.result.current.isSuccess).toBe(true));
        expect(flat.result.current.data?.sisa_hutang).toBe(500000);
    });

    it("W4-B3: usePaymentSummary falls back to receiving + payments aggregation when summary fails", async () => {
        mockApiGet.mockRejectedValueOnce(new Error("Summary unavailable"));
        mockApiGetData.mockResolvedValueOnce({
            uid: "rec-fallback",
            nomor_penerimaan: "RCV-FB",
            nilai_faktur: 200000,
            status_pembayaran: "unpaid",
        });
        mockApiGetList.mockResolvedValueOnce({
            data: [
                {
                    uid: "pay-1",
                    referensi_uid: "rec-fallback",
                    total: 50000,
                    status: "completed",
                    metode_pembayaran: "Cash",
                    created_at: "2026-12-30T10:00:00Z",
                },
            ],
            meta: { current_page: 1, last_page: 1, per_page: 100, total: 1 },
        });

        const { result } = renderHook(() => usePaymentSummary("rec-fallback"), {
            wrapper: createWrapper(),
        });

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data?.total_dibayar).toBe(50000);
        expect(result.current.data?.sisa_hutang).toBe(150000);
        expect(result.current.data?.status_pembayaran).toBe("partial");
    });

    it("W4-B9: useReceivingFinalizer preserves price alert updates when finalizing draft receiving", async () => {
        mockApiPut.mockResolvedValue({ status: "success", data: { uid: "rec-draft" } });
        mockApiPost.mockResolvedValue({ status: "success", data: { uid: "rec-draft", status: "completed" } });

        const items: PurchaseItemLocal[] = [
            {
                temp_uid: "t-1",
                product_uid: "p-1",
                barcode: "8991",
                nama: "Kopi",
                kuantitas: 5,
                harga_estimasi: 12000,
            },
        ];
        const receiving = {
            uid: "rec-draft",
            supplier_uid: "sup-1",
            status: "draft",
            status_pembayaran: "pending",
            tanggal_terima: "2026-12-30",
        } as unknown as Receiving;

        const { result } = renderHook(
            () => {
                const headerForm = useForm<ReceivingHeaderInput>({
                    defaultValues: {
                        purchase_order_uid: null,
                        supplier_uid: "sup-1",
                        nomor_faktur: "INV-1",
                        nilai_faktur: 60000,
                        tanggal_terima: "2026-12-30",
                        status_pembayaran: "pending",
                        metode_transaksi: "credit",
                        cash_account_uid: null,
                        nominal_bayar: 0,
                        catatan: null,
                    },
                });
                return useReceivingFinalizer({
                    currentId: "rec-draft",
                    currentReceiving: receiving,
                    isCurrentNew: false,
                    items,
                    clearAll: vi.fn(),
                    onSaveSuccess: vi.fn(),
                    headerForm,
                    poId: null,
                    poRemainingMap: { current: {} },
                });
            },
            { wrapper: createWrapper() },
        );

        await act(async () => {
            await result.current.handleCompleteWithPrices({
                items: [
                    {
                        product_uid: "p-1",
                        update_harga_jual: true,
                        margin_baru: 25,
                        harga_jual_baru: 15000,
                    },
                ],
            });
        });

        await act(async () => {
            await result.current.handleFinalizeConfirm({
                nomor_faktur: "INV-1",
                nilai_faktur: 60000,
                catatan: null,
                metode_transaksi: "credit",
                cash_account_uid: null,
                nominal_bayar: 0,
            });
        });

        expect(mockApiPut).toHaveBeenCalledTimes(2);
        const updatePayload = mockApiPut.mock.calls[1][1] as {
            items: Array<{ update_harga_jual?: boolean; harga_jual_baru?: number | null; margin_baru?: number | null }>;
        };
        expect(updatePayload.items[0]?.update_harga_jual).toBe(true);
        expect(updatePayload.items[0]?.harga_jual_baru).toBe(15000);
        expect(updatePayload.items[0]?.margin_baru).toBe(25);
    });
});
