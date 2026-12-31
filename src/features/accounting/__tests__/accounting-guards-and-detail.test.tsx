import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockSession } = vi.hoisted(() => ({
    mockSession: {
        data: {
            user: {
                uid: "u-ro",
                name: "Operator",
                roles: ["supervisor"],
                permissions: ["view_production"],
                store_uid: "store-1",
                stores: [{ uid: "store-1", nama: "HQ", is_central: true }],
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

vi.mock("../../api/reports-api", () => ({
    useBalanceSheet: () => ({ data: undefined, isLoading: false, isError: false, refetch: vi.fn() }),
    useGeneralLedger: () => ({ data: { data: [], meta: { current_page: 1, last_page: 1, per_page: 50, total: 0 } }, isLoading: false, isFetching: false }),
    useGeneralLedgerUnbalanced: () => ({ data: { data: [], meta: { current_page: 1, last_page: 1, per_page: 50, total: 0 } }, isLoading: false, isFetching: false, refetch: vi.fn() }),
    useBalanceEntry: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("../../api/coa-api", () => ({
    useFlatChartOfAccounts: () => ({ data: [], isLoading: false }),
}));

vi.mock("../../api/coa-mapping-api", () => ({
    useCoaMappings: () => ({ data: [] }),
}));

vi.mock("../../api/manual-journal-api", () => ({
    useManualJournalDetail: () => ({ data: undefined, isLoading: false, isFetching: false, isError: false }),
}));

vi.mock("../../journal-tutorial/components/journal-tutorial-controller", () => ({
    JournalTutorialController: () => null,
}));

import { BalanceSheetReport } from "../components/balance-sheet";
import { BukuBesarView } from "../components/buku-besar/buku-besar-view";
import { UnbalancedEntriesView } from "../components/unbalanced/unbalanced-entries-view";
import { BalanceSheetDetail } from "../components/balance-sheet/balance-sheet-detail";

function wrapper({ children }: { children: ReactNode }) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

describe("Wave 6 — Accounting RBAC Guards & Voided Journal Badge", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("W6-B3: blocks unauthorized direct access to Balance Sheet, General Ledger & Unbalanced", () => {
        const { unmount: u1 } = render(<BalanceSheetReport />, { wrapper });
        expect(screen.getByText(/Akses Ditolak/i)).toBeInTheDocument();
        u1();

        const { unmount: u2 } = render(<BukuBesarView />, { wrapper });
        expect(screen.getByText(/Akses Ditolak/i)).toBeInTheDocument();
        u2();

        render(<UnbalancedEntriesView />, { wrapper });
        expect(screen.getByText(/Akses Ditolak/i)).toBeInTheDocument();
    });

    it("W6-B2: BalanceSheetDetail renders rose Voided badge instead of green Posted", () => {
        render(
            <BalanceSheetDetail
                journal={{
                    uid: "mj-void-1",
                    reference_number: "MJ-VOID-001",
                    transaction_date: "2026-12-30",
                    description: "Jurnal dibatalkan",
                    status: "voided",
                    created_by: "u-1",
                    created_at: "2026-12-30T08:00:00Z",
                    updated_at: "2026-12-30T08:00:00Z",
                    lines: [],
                }}
                flatAccounts={[]}
                canManageJournals={false}
            />,
            { wrapper }
        );
        expect(screen.getByText(/Voided: MJ-VOID-001/i)).toBeInTheDocument();
        expect(screen.queryByText(/Posted: MJ-VOID-001/i)).not.toBeInTheDocument();
    });
});
