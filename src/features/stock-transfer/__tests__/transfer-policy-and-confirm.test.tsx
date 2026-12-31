import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    mockSettingsState,
    mockSession,
    mockUseOutgoing,
    mockUseIncoming,
    mockUseTransferDetail,
} = vi.hoisted(() => ({
    mockSettingsState: {
        settings: {} as Record<string, string>,
        getSetting: vi.fn((key: string, fallback = "") => mockSettingsState.settings[key] ?? fallback),
    },
    mockSession: {
        data: {
            user: {
                uid: "u-1",
                name: "Admin",
                roles: ["manajer_toko"],
                permissions: ["view_stock_transfers", "view_request_transfers"],
                store_uid: "store-2",
                stores: [{ uid: "store-2", nama: "Cabang Timur", is_central: false }],
            },
        },
        status: "authenticated" as const,
    },
    mockUseOutgoing: vi.fn(),
    mockUseIncoming: vi.fn(),
    mockUseTransferDetail: vi.fn(),
}));

vi.mock("next-auth/react", () => ({
    useSession: () => mockSession,
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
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

vi.mock("@/features/stores/api/stores-api", () => ({
    useStores: () => ({
        data: {
            data: [
                { uid: "store-1", nama: "Toko Pusat", is_central: true },
                { uid: "store-2", nama: "Cabang Timur", is_central: false },
                { uid: "store-3", nama: "Cabang Barat", is_central: false },
            ],
        },
    }),
}));

vi.mock("@/features/settings/api/settings-api", () => ({
    useSettingsQuery: () => ({ data: [], isLoading: false }),
}));

vi.mock("../api/stock-transfer-api", () => ({
    useCreateStockTransfer: () => ({ mutate: vi.fn(), isPending: false }),
    useUpdateStockTransfer: () => ({ mutate: vi.fn(), isPending: false }),
    useStockTransferDetail: (...args: unknown[]) => mockUseTransferDetail(...args),
}));

vi.mock("@/features/request-transfer/api/request-transfer-api", () => ({
    useOutgoingRequestTransfers: (...args: unknown[]) => mockUseOutgoing(...args),
    useIncomingRequestTransfers: (...args: unknown[]) => mockUseIncoming(...args),
}));

import { TransferCreatePage } from "../components/transfer-create-page";
import { ReceivingConfirmDialog } from "../components/detail/receiving-confirm-dialog";
import { RequestTransferListPage } from "@/features/request-transfer/components/request-transfer-list-page";
import { TRANSFER_SHIPMENT_STATUS } from "../constants";
import type { StockTransferItem } from "../types";

function createWrapper() {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    return function Wrapper({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    };
}

describe("Wave 4 — Transfer Policy Guards, Request Dual Query & Confirm Dialog", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockSettingsState.settings = { branch_can_transfer_to_other_branch: "false" };
        mockSession.data.user.permissions = ["view_stock_transfers", "view_request_transfers"];
        mockUseTransferDetail.mockReturnValue({ data: undefined, isLoading: false });
        mockUseOutgoing.mockReturnValue({ data: { data: [] }, isLoading: false, isFetching: false });
        mockUseIncoming.mockReturnValue({ data: { data: [] }, isLoading: false, isFetching: false });
    });

    it("W4-B8: TransferCreatePage denies user without manage_stock_transfers permission", async () => {
        render(<TransferCreatePage />, { wrapper: createWrapper() });
        await waitFor(() => expect(screen.getByText("Akses Ditolak")).toBeInTheDocument());
    });

    it("W4-B8: TransferCreatePage locks non-draft transfer from editing", async () => {
        mockSession.data.user.permissions = ["manage_stock_transfers"];
        mockUseTransferDetail.mockReturnValue({
            data: {
                uid: "trf-1",
                status: "sent",
                store_uid_destination: "store-1",
                items: [],
            },
            isLoading: false,
        });

        render(<TransferCreatePage editUid="trf-1" />, { wrapper: createWrapper() });
        await waitFor(() => expect(screen.getByText("Status Terkunci")).toBeInTheDocument());
    });

    it("W4-B7: RequestTransferListPage enables only the active mode query", () => {
        render(<RequestTransferListPage mode="outgoing" />, { wrapper: createWrapper() });
        expect(mockUseOutgoing).toHaveBeenCalledWith(expect.anything(), { enabled: true });
        expect(mockUseIncoming).toHaveBeenCalledWith(expect.anything(), { enabled: false });
    });

    it("W4-B10: ReceivingConfirmDialog uses unique form id, blocks double-submit when loading, and stays open on false", async () => {
        const item = {
            uid: "item-1",
            product_uid: "p-1",
            kuantitas: 10,
            product: { uid: "p-1", nama: "Produk Uji" },
        } as unknown as StockTransferItem;

        const onConfirm = vi.fn().mockResolvedValue(false);
        const onOpenChange = vi.fn();

        const { rerender } = render(
            <ReceivingConfirmDialog
                open={true}
                onOpenChange={onOpenChange}
                item={item}
                mode={TRANSFER_SHIPMENT_STATUS.RECEIVED}
                qtyDiterima={8}
                onConfirm={onConfirm}
                isLoading={false}
            />,
        );

        const form = document.getElementById("transfer-dialog-confirm-receive-form");
        expect(form).not.toBeNull();
        expect(document.querySelectorAll("#transfer-dialog-confirm-receive").length).toBe(1);

        fireEvent.click(screen.getByRole("button", { name: /Ya, Terima Item/i }));
        await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
        expect(onOpenChange).not.toHaveBeenCalledWith(false);

        rerender(
            <ReceivingConfirmDialog
                open={true}
                onOpenChange={onOpenChange}
                item={item}
                mode={TRANSFER_SHIPMENT_STATUS.RECEIVED}
                qtyDiterima={8}
                onConfirm={onConfirm}
                isLoading={true}
            />,
        );

        const input = screen.getByPlaceholderText(/Dus penyok/i);
        fireEvent.keyDown(input, { key: "Enter" });
        expect(onConfirm).toHaveBeenCalledTimes(1);
    });
});
