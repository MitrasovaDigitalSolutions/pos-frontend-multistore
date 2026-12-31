import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAssetSchema, updateAssetSchema } from "../schemas/asset-schema";
import { assetCategorySchema } from "../schemas/asset-category-schema";
import { assetPenyusutanSchema, bulkAssetPenyusutanSchema } from "../schemas/asset-penyusutan-schema";
import { sellAssetSchema } from "../schemas/asset-sell-schema";

const { mockSession, mockUseAssets } = vi.hoisted(() => ({
    mockSession: {
        data: {
            user: {
                uid: "u-kasir",
                name: "Operator",
                roles: ["supervisor"],
                permissions: ["view_production"],
                store_uid: "store-1",
                stores: [{ uid: "store-1", nama: "HQ", is_central: true }],
            },
        },
        status: "authenticated" as const,
    },
    mockUseAssets: vi.fn(() => ({ data: undefined, isLoading: false, isFetching: false, refetch: vi.fn() })),
}));

vi.mock("next-auth/react", () => ({
    useSession: () => mockSession,
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

vi.mock("../api/assets-api", () => ({
    useAssets: mockUseAssets,
    useAssetSummary: () => ({ data: undefined, isLoading: false }),
    useDeleteAsset: () => ({ mutate: vi.fn(), isPending: false }),
    useAssetDetail: () => ({ data: undefined, isLoading: false, isFetching: false, refetch: vi.fn() }),
    useDeleteAssetPenyusutan: () => ({ mutate: vi.fn(), isPending: false }),
    useBulkAssetPenyusutan: () => ({ mutate: vi.fn(), isPending: false }),
    useSellAsset: () => ({ mutate: vi.fn(), isPending: false }),
    useCreateAsset: () => ({ mutate: vi.fn(), isPending: false }),
    useUpdateAsset: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("../api/asset-categories-api", () => ({
    useAssetCategories: () => ({ data: [], isLoading: false }),
}));

vi.mock("../tutorial/components/assets-tutorial-controller", () => ({
    AssetsTutorialController: () => null,
}));

import { AssetsPage } from "../components/assets/assets-page";

function wrapper({ children }: { children: ReactNode }) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

describe("Wave 6 — Assets Schemas & RBAC Guards", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("W6-B6: asset schemas reject whitespace names and invalid residual/acquisition values", () => {
        expect(
            createAssetSchema.safeParse({
                nama: "   ",
                asset_category_uid: "cat-1",
                tanggal_perolehan: "2026-12-30",
                harga_perolehan: 1000000,
                nilai_residu: 0,
                sumber_perolehan: "kas",
                cash_account_uid: "cash-1",
            }).success
        ).toBe(false);

        expect(
            createAssetSchema.safeParse({
                nama: "Mesin Jahit",
                asset_category_uid: "cat-1",
                tanggal_perolehan: "2026-12-30",
                harga_perolehan: 1000000,
                nilai_residu: 1000000,
                sumber_perolehan: "kas",
                cash_account_uid: "cash-1",
            }).success
        ).toBe(false);

        expect(updateAssetSchema.safeParse({ nama: "   " }).success).toBe(false);
        expect(assetCategorySchema.safeParse({ nama: "   " }).success).toBe(false);
        expect(assetPenyusutanSchema.safeParse({ tanggal: "2026-12-30", nominal: 0 }).success).toBe(false);
        expect(bulkAssetPenyusutanSchema.safeParse({ tanggal: "2026-12-30", items: [] }).success).toBe(false);
        expect(
            sellAssetSchema.safeParse({
                tanggal_jual: "2026-12-30",
                nominal_jual: 0,
                cash_account_uid: "cash-1",
            }).success
        ).toBe(true);
    });

    it("W6-B5: AssetsPage denies access and disables queries without view_assets", () => {
        render(<AssetsPage />, { wrapper });
        expect(screen.getByText(/Akses Ditolak/i)).toBeInTheDocument();
        expect(mockUseAssets).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ enabled: false })
        );
    });
});
