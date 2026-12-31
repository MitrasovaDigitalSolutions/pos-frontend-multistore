import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { calculateFinalPricePreview } from "../utils/pricing-calculator";
import { ProductPricingWorkspace } from "../components/detail/product-pricing-workspace";
import { PriceRadarPage } from "../components/radar/price-radar-page";
import { CostMappingBoard } from "../components/cost-mapping/cost-mapping-board";

const mockPush = vi.fn();
const mockRefetch = vi.fn();
const mockSession: {
    data: { user: { roles: string[]; permissions: string[] } } | null;
    status: "authenticated" | "loading" | "unauthenticated";
} = {
    data: { user: { roles: ["admin"], permissions: [] } },
    status: "authenticated",
};
const mockRecQuery = {
    data: null,
    isLoading: false,
    isError: true,
    error: new Error("Produk tidak ditemukan"),
    refetch: mockRefetch,
};

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: mockPush, replace: vi.fn(), back: vi.fn() }),
    usePathname: () => "/admin/manufacturing/price-recommendations/bad-uid",
    useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next-auth/react", () => ({
    useSession: () => mockSession,
}));

vi.mock("@/hooks/use-app-router", () => ({
    useAppRouter: () => ({ push: mockPush, replace: vi.fn(), back: vi.fn() }),
}));

vi.mock("@/hooks/use-branch-policy", () => ({
    useBranchPolicy: () => true,
}));

vi.mock("@tanstack/react-query", async () => {
    const actual = await vi.importActual<typeof import("@tanstack/react-query")>(
        "@tanstack/react-query",
    );
    return { ...actual, useQueryClient: () => ({ invalidateQueries: vi.fn() }) };
});

vi.mock("../api/pricing-api", () => ({
    usePricingProductInfo: () => ({ data: null }),
    useProductPriceRecommendation: () => mockRecQuery,
    useCalculateProductPrice: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useApplyProductPrice: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useRadarPriceSummary: () => ({ data: null, isLoading: false }),
    useRadarPriceRecommendations: () => ({ data: null, isLoading: false, isFetching: false }),
    useCalculateBulkPriceRecommendations: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useCostMappingBoard: () => ({ data: null, isLoading: false }),
    useSyncCostMappings: () => ({ mutate: vi.fn(), isPending: false }),
}));

describe("Wave 7 — Pricing Calculator Guards, Error Fallback & Auth Loading", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockSession.data = { user: { roles: ["admin"], permissions: [] } };
        mockSession.status = "authenticated";
        mockRecQuery.isLoading = false;
        mockRecQuery.isError = true;
    });

    it("W7-B12: calculateFinalPricePreview clamps Infinity & NaN cleanly", () => {
        const res = calculateFinalPricePreview({
            finalSellingPrice: Number.POSITIVE_INFINITY,
            currentSellingPrice: Number.NaN,
            fullCostPerUnit: 10000,
            targetMarginPercent: 20,
            batchQty: 0,
        });
        expect(res.finalSellingPrice).toBe(0);
        expect(Number.isFinite(res.profitPerUnit)).toBe(true);
        expect(Number.isFinite(res.projectedBatchProfit)).toBe(true);
    });

    it("W7-B11: ProductPricingWorkspace renders error fallback instead of infinite skeleton", () => {
        render(<ProductPricingWorkspace productUid="bad-uid" />);
        expect(screen.getByText(/Gagal Memuat Rekomendasi Harga Produk/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Kembali ke Radar/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Coba Lagi/i })).toBeInTheDocument();
    });

    it("W7-B10: PriceRadarPage and CostMappingBoard do not flash AccessDeniedState while loading", () => {
        mockSession.status = "loading";
        mockSession.data = null;
        render(<PriceRadarPage />);
        expect(screen.queryByText("Akses Ditolak")).toBeNull();
        render(<CostMappingBoard />);
        expect(screen.queryByText("Akses Ditolak")).toBeNull();
    });
});
