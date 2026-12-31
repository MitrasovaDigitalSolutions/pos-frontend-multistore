import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { opnameHeaderSchema } from "../schemas/opname-schema";
import { adjustmentSchema } from "../schemas/adjustment-schema";

const { mockSettingsState, mockSession, mockUseOpnameDetail, mockUseOpnameItems } = vi.hoisted(() => ({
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
                permissions: ["view_inventory", "manage_inventory"],
                store_uid: "store-2",
                stores: [{ uid: "store-2", nama: "Cabang Timur", is_central: false }],
            },
        },
        status: "authenticated" as const,
    },
    mockUseOpnameDetail: vi.fn(),
    mockUseOpnameItems: vi.fn(),
}));

vi.mock("next-auth/react", () => ({
    useSession: () => mockSession,
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

vi.mock("@/hooks/use-app-router", () => ({
    useAppRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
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

vi.mock("@/features/master/brands/api/brands-api", () => ({
    useBrands: () => ({ data: { data: [] } }),
}));

vi.mock("@/features/master/categories/api/categories-api", () => ({
    useCategories: () => ({ data: { data: [] } }),
}));

vi.mock("../api/stock-api", () => ({
    useOpnameDetail: (...args: unknown[]) => mockUseOpnameDetail(...args),
    useOpnameItems: (...args: unknown[]) => mockUseOpnameItems(...args),
    useActivityLogs: () => ({ data: { data: [] }, isLoading: false }),
    useFinalizeOpname: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateOpname: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useScanOpnameItem: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateOpnameItemRow: () => ({ mutate: vi.fn(), isPending: false }),
    useDeleteOpnameItemRow: () => ({ mutate: vi.fn(), isPending: false }),
    useOpnameProgress: () => ({ data: null }),
}));

import { OpnameItemsPage } from "../components/opname-items-page";
import { OpnameDetailPage } from "../components/opname-detail-page";

function createWrapper() {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    return function Wrapper({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    };
}

describe("Wave 4 — Stock Schemas & Opname Policy Guards", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockSettingsState.settings = { branch_can_stock_opname: "true" };
        mockSession.data.user.permissions = ["view_inventory", "manage_inventory"];
        mockUseOpnameItems.mockReturnValue({
            data: {
                data: [],
                meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 },
                summary: { total_count: 0, match_count: 0, positive_count: 0, negative_count: 0 },
            },
            isLoading: false,
            isFetching: false,
            refetch: vi.fn(),
        });
    });

    it("W4-B6: opnameHeaderSchema and adjustmentSchema trim whitespace", () => {
        expect(opnameHeaderSchema.safeParse({ catatan: "   " }).success).toBe(false);
        expect(opnameHeaderSchema.parse({ catatan: "  Opname Bulanan  " }).catatan).toBe(
            "Opname Bulanan",
        );

        expect(
            adjustmentSchema.safeParse({ product_uid: "p-1", kuantitas: 0, alasan: "koreksi" })
                .success,
        ).toBe(false);
        expect(
            adjustmentSchema.safeParse({ product_uid: "p-1", kuantitas: -3, alasan: "   " })
                .success,
        ).toBe(false);
        expect(
            adjustmentSchema.parse({ product_uid: "p-1", kuantitas: "-3", alasan: "  Rusak  " }),
        ).toEqual({ product_uid: "p-1", kuantitas: -3, alasan: "Rusak" });
    });

    it("W4-B6: OpnameItemsPage blocks access when branch_can_stock_opname is false", () => {
        mockSettingsState.settings = { branch_can_stock_opname: "false" };
        mockUseOpnameDetail.mockReturnValue({
            data: { uid: "op-1", nomor_opname: "OPN-01", status: "draft", catatan: "Test" },
            isLoading: false,
            refetch: vi.fn(),
        });

        render(<OpnameItemsPage opnameId="op-1" />, { wrapper: createWrapper() });
        expect(screen.getByText("Stock Opname Dinonaktifkan")).toBeInTheDocument();
    });

    it("W4-B6: OpnameItemsPage locks non-draft opname from editing", () => {
        mockUseOpnameDetail.mockReturnValue({
            data: { uid: "op-2", nomor_opname: "OPN-02", status: "completed", catatan: "Done" },
            isLoading: false,
            refetch: vi.fn(),
        });

        render(<OpnameItemsPage opnameId="op-2" />, { wrapper: createWrapper() });
        expect(screen.getByText("Status Terkunci")).toBeInTheDocument();
    });

    it("W4-B6: OpnameDetailPage hides Edit & Finalize actions when branch policy forbids opname", () => {
        mockSettingsState.settings = { branch_can_stock_opname: "false" };
        mockUseOpnameDetail.mockReturnValue({
            data: {
                uid: "op-3",
                nomor_opname: "OPN-03",
                status: "draft",
                catatan: "Draft Branch",
                created_at: "2026-12-30T10:00:00Z",
            },
            isLoading: false,
            error: null,
        });

        render(<OpnameDetailPage opnameId="op-3" />, { wrapper: createWrapper() });
        expect(screen.queryByRole("button", { name: /Edit Koreksi Barang/i })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Finalisasi & Update Stok/i })).not.toBeInTheDocument();
    });
});
