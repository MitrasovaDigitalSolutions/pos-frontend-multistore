import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { consignmentPaymentSchema, consignmentReceivingSchema } from "../schemas/consignment-schema";
import type { ConsignmentReceiving } from "../types";

const { mockSession } = vi.hoisted(() => ({
    mockSession: {
        data: {
            user: {
                uid: "u-op",
                name: "Operator",
                roles: ["supervisor"],
                permissions: ["view_production"],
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

vi.mock("@/hooks/use-app-router", () => ({
    useAppRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

vi.mock("../api/consignment-api", () => ({
    useConsignmentReceivings: () => ({ data: { data: [] }, isLoading: false, isFetching: false }),
    useCompleteConsignmentMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useVoidConsignmentMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useDeleteConsignmentDraftMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useCreateConsignmentDraftMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateConsignmentDraftMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useBulkConsignmentMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useCompareConsignmentPricesMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("@/features/master/suppliers/api/suppliers-api", () => ({
    useAllSuppliers: () => ({ data: [], isLoading: false }),
    useSuppliers: () => ({ data: { data: [] }, isLoading: false }),
}));

import { ConsignmentList } from "../components/list/consignment-list";
import { ConsignmentCreatePage } from "../components/create/consignment-create-page";

function createWrapper() {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    return function Wrapper({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    };
}

describe("Wave 5 — Consignment Schemas, Permission Guards & Draft Lock", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockSession.data.user.permissions = ["view_production"];
    });

    it("W5-B6: consignmentReceivingSchema enforces required fields and due date >= receive date", () => {
        const badDateOrder = consignmentReceivingSchema.safeParse({
            supplier_uid: "sup-1",
            tanggal_terima: "2026-12-30",
            tanggal_jatuh_tempo: "2026-12-20",
            items: [
                {
                    product_uid: "p-1",
                    kuantitas: "2",
                    harga_beli: "10000",
                    update_harga_jual: false,
                },
            ],
        });
        expect(badDateOrder.success).toBe(false);
        if (!badDateOrder.success) {
            expect(badDateOrder.error.issues[0]?.path).toEqual(["tanggal_jatuh_tempo"]);
        }

        const ok = consignmentReceivingSchema.safeParse({
            supplier_uid: "sup-1",
            tanggal_terima: "2026-12-30",
            tanggal_jatuh_tempo: "2027-01-15",
            items: [
                {
                    product_uid: "p-1",
                    kuantitas: "0.5",
                    harga_beli: "10000",
                    update_harga_jual: false,
                },
            ],
        });
        expect(ok.success).toBe(true);

        expect(
            consignmentPaymentSchema.safeParse({
                jumlah_bayar: "-1",
                cash_account_uid: "cash-1",
            }).success,
        ).toBe(false);
        expect(
            consignmentPaymentSchema.parse({
                jumlah_bayar: "50000",
                cash_account_uid: "cash-1",
            }).jumlah_bayar,
        ).toBe(50000);
    });

    it("W5-B7: ConsignmentList and ConsignmentCreatePage block unauthorized users", () => {
        const w = createWrapper();
        const { unmount } = render(<ConsignmentList />, { wrapper: w });
        expect(screen.getByText("Akses Ditolak")).toBeInTheDocument();
        unmount();

        render(<ConsignmentCreatePage />, { wrapper: w });
        expect(screen.getByText("Akses Ditolak")).toBeInTheDocument();
    });

    it("W5-B7: ConsignmentCreatePage locks non-draft edit", () => {
        mockSession.data.user.permissions = ["manage_consignment"];
        const completed = {
            uid: "cns-1",
            nomor_konsinyasi: "CNS-001",
            status: "completed",
            supplier_uid: "sup-1",
            items: [],
        } as unknown as ConsignmentReceiving;

        render(<ConsignmentCreatePage initialData={completed} />, { wrapper: createWrapper() });
        expect(screen.getByText("Status Terkunci")).toBeInTheDocument();
    });
});
