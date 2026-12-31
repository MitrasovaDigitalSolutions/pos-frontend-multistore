import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StoreProductEditDialog } from "../components/store-product-edit-dialog";
import type { Product } from "../types";

const mocks = vi.hoisted(() => ({
    isCentralStore: false,
    policies: {
        branch_can_edit_product_price: false,
        branch_can_edit_master_data: false,
        branch_can_manual_stock_adjustment: false,
    } as Record<string, boolean>,
    updateMutate: vi.fn(),
    toggleMutate: vi.fn(),
    toastError: vi.fn(),
    toastSuccess: vi.fn(),
}));

vi.mock("../api/product-store-api", () => ({
    useUpdateProductStore: () => ({ mutate: mocks.updateMutate, isPending: false }),
}));

vi.mock("../api/products-api", () => ({
    useToggleProductStatus: () => ({
        mutate: mocks.toggleMutate,
        mutateAsync: vi.fn().mockResolvedValue({}),
        isPending: false,
    }),
}));

vi.mock("@/stores/active-store-store", () => ({
    useActiveStoreStore: (selector: (s: { activeStoreUid: string }) => string) =>
        selector({ activeStoreUid: "store-2" }),
}));

vi.mock("@/stores/license-store", () => ({
    useHasManufacturingLicense: () => true,
}));

vi.mock("@/hooks/use-active-store", () => ({
    useIsCentralStore: () => mocks.isCentralStore,
}));

vi.mock("@/hooks/use-branch-policy", () => ({
    useBranchPolicy: (key: string) => mocks.policies[key] ?? false,
}));

vi.mock("@/components/shared/product-barcode-dialog", () => ({
    ProductBarcodeDialog: () => null,
}));

vi.mock("../components/product-adjustment-dialog", () => ({
    ProductAdjustmentDialog: () => null,
}));

vi.mock("sonner", () => ({
    toast: {
        error: mocks.toastError,
        success: mocks.toastSuccess,
    },
}));

const sampleProduct: Product = {
    uid: "prod-1",
    nama: "Air Mineral Dus",
    merek: "Aqua",
    barcode: "POS-GRS-01",
    harga: 50000,
    harga_jual: 50000,
    harga_beli: 35000,
    margin: 42.86,
    stok: 25,
    is_grosir: false,
    is_jasa: false,
    is_raw_material: false,
    status: "active",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
};

describe("StoreProductEditDialog policies & validations", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.isCentralStore = false;
        mocks.policies = {
            branch_can_edit_product_price: false,
            branch_can_edit_master_data: false,
            branch_can_manual_stock_adjustment: false,
        };
    });

    it("renders read-only mode when branch cannot edit price or master data", () => {
        render(
            <StoreProductEditDialog open={true} onOpenChange={vi.fn()} product={sampleProduct} />
        );

        expect(screen.getByText("Detail Produk Toko (Hanya Lihat)")).toBeInTheDocument();
        expect(screen.getAllByRole("button", { name: "Tutup" }).length).toBeGreaterThanOrEqual(2);
        expect(screen.queryByRole("button", { name: /Simpan Perubahan/i })).not.toBeInTheDocument();
    });

    it("calls toggleStatus without calling updateProductStore when branch only toggles status (Regression W3-B4)", async () => {
        mocks.policies.branch_can_edit_master_data = true;
        mocks.policies.branch_can_edit_product_price = false;

        render(
            <StoreProductEditDialog open={true} onOpenChange={vi.fn()} product={sampleProduct} />
        );

        const statusSwitch = screen.getByRole("switch", { name: /Status Produk/i });
        fireEvent.click(statusSwitch);

        const submitBtn = screen.getByRole("button", { name: /Simpan Perubahan/i });
        fireEvent.click(submitBtn);

        await waitFor(() => {
            expect(mocks.toggleMutate).toHaveBeenCalledTimes(1);
        });
        expect(mocks.toggleMutate).toHaveBeenCalledWith(
            { uid: "prod-1", status: "inactive" },
            expect.any(Object)
        );
        expect(mocks.updateMutate).not.toHaveBeenCalled();
    });

    it("shows rose loss warning when harga_jual is below harga_beli (Regression W3-B9)", () => {
        mocks.isCentralStore = true;
        mocks.policies.branch_can_edit_product_price = true;
        mocks.policies.branch_can_edit_master_data = true;

        render(
            <StoreProductEditDialog
                open={true}
                onOpenChange={vi.fn()}
                product={{ ...sampleProduct, harga: 25000, harga_jual: 25000, harga_beli: 35000 }}
            />
        );

        expect(screen.getByText("Harga jual di bawah harga beli")).toBeInTheDocument();
        expect(screen.getByText(/Peringatan Rugi/i)).toBeInTheDocument();
    });

    it("rejects invalid wholesale configuration when submitting editable prices", async () => {
        mocks.isCentralStore = true;
        mocks.policies.branch_can_edit_product_price = true;
        mocks.policies.branch_can_edit_master_data = true;

        render(
            <StoreProductEditDialog
                open={true}
                onOpenChange={vi.fn()}
                product={{
                    ...sampleProduct,
                    is_grosir: true,
                    min_qty_grosir: 1,
                    harga_grosir: 40000,
                }}
            />
        );

        fireEvent.click(screen.getByRole("button", { name: /Simpan Perubahan/i }));

        await waitFor(() => {
            expect(mocks.toastError).toHaveBeenCalledWith("Minimal qty grosir harus minimal 2");
        });
        expect(mocks.updateMutate).not.toHaveBeenCalled();
    });
});
