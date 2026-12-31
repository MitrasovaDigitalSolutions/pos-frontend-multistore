import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isInvalidDateRange } from "@/lib/date-utils";

const { mockSession, mockStore, mockCentralOverview, mockSalesByCategory } = vi.hoisted(() => ({
    mockSession: {
        data: {
            user: {
                uid: "u-br",
                name: "Manajer Cabang",
                roles: ["manajer_toko"],
                permissions: ["view_products"],
                store_uid: "store-2",
                stores: [{ uid: "store-2", nama: "Cabang", is_central: false }],
            },
        },
        status: "authenticated" as const,
    },
    mockStore: {
        activeStore: { uid: "store-2", nama: "Cabang", is_central: false },
        isCentralStore: false,
    },
    mockCentralOverview: vi.fn(() => ({ data: undefined, isLoading: false, isFetching: false, refetch: vi.fn() })),
    mockSalesByCategory: vi.fn(() => ({ data: undefined, isLoading: false, isFetching: false, refetch: vi.fn() })),
}));

vi.mock("next-auth/react", () => ({
    useSession: () => mockSession,
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

vi.mock("@/hooks/use-active-store", () => ({
    useActiveStore: () => mockStore,
}));

vi.mock("../api/central-reports-api", () => ({
    useCentralOverview: mockCentralOverview,
    useCentralStoresComparison: () => ({ data: undefined, isLoading: false, refetch: vi.fn() }),
    useCentralSalesTrend: () => ({ data: undefined, isLoading: false, refetch: vi.fn() }),
    useCentralInventory: () => ({ data: undefined, isLoading: false, refetch: vi.fn() }),
    getCentralPrintStoresUrl: () => "/api/proxy/v1/reports/central/print/stores",
    getCentralPrintProductsUrl: () => "/api/proxy/v1/reports/central/print/products",
}));

vi.mock("../api/reports-api", () => ({
    useSalesByCategory: mockSalesByCategory,
}));

vi.mock("@/features/master/categories/api/categories-api", () => ({
    useCategories: () => ({ data: { data: [] }, isLoading: false }),
}));

vi.mock("@/features/stores/api/stores-api", () => ({
    useStores: () => ({ data: { data: [] } }),
}));

vi.mock("../tutorial/components/reports-tutorial-controller", () => ({
    ReportsTutorialController: () => null,
}));

import { CentralReportPage } from "../components/central/central-report-page";
import { SalesByCategoryView } from "../components/by-category/sales-by-category-view";
import { SalesByCategoryTable } from "../components/by-category/sales-by-category-table";

function wrapper({ children }: { children: ReactNode }) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

describe("Wave 6 — Reports RBAC Guards, Date Range & Zero-Sales Math", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("W6-B8: isInvalidDateRange detects from > to strictly", () => {
        expect(isInvalidDateRange("2026-12-31", "2026-12-01")).toBe(true);
        expect(isInvalidDateRange("2026-12-01", "2026-12-31")).toBe(false);
        expect(isInvalidDateRange("2026-12-01", "2026-12-01")).toBe(false);
        expect(isInvalidDateRange("", "2026-12-01")).toBe(false);
    });

    it("W6-B7: CentralReportPage blocks non-admin and disables queries", () => {
        render(<CentralReportPage />, { wrapper });
        expect(screen.getByText(/Akses Ditolak/i)).toBeInTheDocument();
        expect(mockCentralOverview).toHaveBeenCalledWith(
            expect.any(String),
            expect.any(String),
            expect.any(Array),
            expect.objectContaining({ enabled: false })
        );
    });

    it("W6-B7: SalesByCategoryView blocks user without view_reports and disables queries", () => {
        render(<SalesByCategoryView />, { wrapper });
        expect(screen.getByText(/Akses Ditolak/i)).toBeInTheDocument();
        expect(mockSalesByCategory).toHaveBeenCalledWith(
            expect.any(String),
            expect.any(String),
            expect.any(Array),
            expect.objectContaining({ enabled: false })
        );
    });

    it("W6-B9: SalesByCategoryTable footer renders 0% when total sales are zero", () => {
        render(
            <SalesByCategoryTable
                data={[
                    {
                        category_uid: "cat-1",
                        category: "Minuman",
                        total_sales: 0,
                        total_profit: 0,
                        total_quantity: 0,
                        percentage_sales: 0,
                    },
                ]}
                isLoading={false}
            />
        );
        expect(screen.getByText("0%")).toBeInTheDocument();
        expect(screen.queryByText("100%")).not.toBeInTheDocument();
    });
});
