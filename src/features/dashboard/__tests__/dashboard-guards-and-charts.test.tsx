import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockSession, mockUseSalesHistory, mockUseTransactions } = vi.hoisted(() => ({
    mockSession: {
        data: {
            user: {
                uid: "u-sup",
                name: "Supervisor",
                roles: ["supervisor"],
                permissions: ["view_production"],
                store_uid: "store-1",
                stores: [{ uid: "store-1", nama: "HQ", is_central: true }],
            },
        },
        status: "authenticated" as const,
    },
    mockUseSalesHistory: vi.fn(() => ({ data: [], isLoading: false })),
    mockUseTransactions: vi.fn(() => ({
        data: {
            data: [
                {
                    uid: "trx-1",
                    store_uid: "store-1",
                    user_uid: "u-1",
                    nomor_transaksi: "TRX-SAFE-01",
                    subtotal: 10000,
                    pajak: 0,
                    diskon: 0,
                    total: 10000,
                    status: "completed",
                    metode_pembayaran: "cash",
                    items: undefined,
                    created_at: "not-a-date",
                    updated_at: "not-a-date",
                },
            ],
            meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
        },
        isLoading: false,
    })),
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

vi.mock("../api/dashboard-api", () => ({
    useDashboardSummary: () => ({ data: undefined, isLoading: false }),
    useSalesHistory: mockUseSalesHistory,
    useJasaVsProduct: () => ({ data: undefined, isLoading: false }),
    useTransactions: mockUseTransactions,
}));

import { Dashboard } from "../dashboard";
import { RevenueChart } from "../components/revenue-chart";
import { RecentOrdersTable } from "../components/recent-orders-table";
import { StatMiniCards } from "../components/stat-mini-cards";

function wrapper({ children }: { children: ReactNode }) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

describe("Wave 6 — Dashboard Guards, Empty Chart & Null Safety", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("W6-B7: Dashboard renders AccessDeniedState without view_reports", () => {
        render(<Dashboard />, { wrapper });
        expect(screen.getByText(/Akses Ditolak/i)).toBeInTheDocument();
    });

    it("W6-B9: RevenueChart renders empty state instead of fabricating fake demo revenue", () => {
        render(<RevenueChart summary={undefined} />, { wrapper });
        expect(screen.getByText(/Belum ada data histori penjualan/i)).toBeInTheDocument();
    });

    it("W6-B9: RecentOrdersTable handles missing items and invalid dates safely", () => {
        render(<RecentOrdersTable />, { wrapper });
        expect(screen.getByText("TRX-SAFE-01")).toBeInTheDocument();
        expect(screen.getByText("0 Item")).toBeInTheDocument();
    });

    it("W6-B9: StatMiniCards formats negative netProfit compactly with rose margin badge", () => {
        render(
            <StatMiniCards
                summary={{
                    net_sales: 2000000,
                    gross_sales: 2000000,
                    sales_count: 2,
                    items_sold: 2,
                    tax_total: 0,
                    discount_total: 0,
                    total_cogs: 2500000,
                    gross_profit: -500000,
                    profit_margin: -25,
                    total_expenses: 1000000,
                    total_recurring_expenses: 0,
                    total_one_time_expenses: 1000000,
                    net_profit: -1500000,
                    top_products: [],
                    top_products_by_quantity: [],
                    top_products_by_profit: [],
                    top_categories: [],
                }}
            />
        );
        expect(screen.getByText("-1.50jt")).toBeInTheDocument();
        const badge = screen.getByText("-75.0%");
        expect(badge.className).toContain("text-rose-600");
    });
});
