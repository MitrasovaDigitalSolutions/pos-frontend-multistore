import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { voidPaymentSchema } from "../components/member-payment-void-dialog";

const { mockSession } = vi.hoisted(() => ({
    mockSession: {
        data: {
            user: {
                uid: "u-ro",
                name: "Auditor Purchase",
                roles: ["viewer"],
                permissions: ["view_purchase"],
                store_uid: "store-1",
                stores: [{ uid: "store-1", nama: "Toko Pusat", is_central: true }],
            },
        },
        status: "authenticated" as const,
    },
}));

vi.mock("next-auth/react", () => ({
    useSession: () => mockSession,
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@tanstack/react-virtual", () => ({
    useVirtualizer: ({ count, estimateSize }: { count: number; estimateSize: () => number }) => {
        const size = estimateSize();
        return {
            getVirtualItems: () =>
                Array.from({ length: count }, (_, index) => ({
                    index,
                    key: index,
                    start: index * size,
                    end: (index + 1) * size,
                    size,
                    lane: 0,
                })),
            getTotalSize: () => count * size,
            measureElement: vi.fn(),
        };
    },
}));

vi.mock("@/hooks/use-app-router", () => ({
    useAppRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

vi.mock("@/stores/active-store-store", () => ({
    useActiveStoreStore: () => ({ activeStoreUid: "store-1" }),
}));

vi.mock("@/features/purchase/api/purchase-api", () => ({
    useReceivingDebts: () => ({
        data: {
            data: [
                {
                    uid: "rec-1",
                    nomor_penerimaan: "RCV-001",
                    nomor_faktur: "INV-001",
                    nilai_faktur: 350000,
                    total_dibayar: 0,
                    sisa_hutang: 350000,
                    status_pembayaran: "unpaid",
                    tanggal_terima: "2026-12-30T08:00:00Z",
                    created_at: "2026-12-30T08:00:00Z",
                },
            ],
            meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
        },
        isLoading: false,
        isFetching: false,
    }),
    useCashAccounts: () => ({ data: [], isLoading: false }),
    useBulkCreatePayment: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("../tutorial/components/hutang-tutorial-controller", () => ({
    HutangTutorialController: () => null,
}));

import { SupplierDebtsDetailPage } from "../components/supplier-debts-detail-page";

function createWrapper() {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    return function Wrapper({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    };
}

describe("Wave 5 — Debts Void Schema & Supplier Debt Permission Guards", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("W5-B4: voidPaymentSchema rejects whitespace-only reason and trims valid input", () => {
        expect(voidPaymentSchema.safeParse({ alasan: "   " }).success).toBe(false);
        expect(voidPaymentSchema.parse({ alasan: "  Salah input  " }).alasan).toBe("Salah input");
    });

    it("W5-B5: SupplierDebtsDetailPage hides Pay and Bulk Pay actions without manage_purchase", () => {
        render(
            <SupplierDebtsDetailPage supplierUid="sup-1" supplierName="Supplier Kain Bandung" />,
            { wrapper: createWrapper() },
        );
        expect(screen.getByText("RCV-001")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /^Bayar$/i })).not.toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: /Pelunasan Sekaligus/i }),
        ).not.toBeInTheDocument();
        const checkboxes = screen.getAllByRole("checkbox");
        expect(checkboxes.length).toBeGreaterThan(0);
        checkboxes.forEach((cb) => {
            expect(cb).toBeDisabled();
        });
    });
});
