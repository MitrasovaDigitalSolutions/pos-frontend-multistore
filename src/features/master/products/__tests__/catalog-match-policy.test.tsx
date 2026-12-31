import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CatalogMatchDialog } from "../components/catalog-match-dialog";

const mocks = vi.hoisted(() => ({
    canCreateProduct: false,
}));

vi.mock("@/stores/active-store-store", () => ({
    useActiveStoreStore: (selector: (s: { activeStoreUid: string }) => string) =>
        selector({ activeStoreUid: "store-2" }),
}));

vi.mock("@/hooks/use-branch-policy", () => ({
    useBranchPolicy: (key: string) =>
        key === "branch_can_create_product" ? mocks.canCreateProduct : false,
}));

vi.mock("@/features/stores/api/stores-api", () => ({
    useStores: () => ({ data: { data: [{ uid: "store-2", nama: "Cabang Timur" }] } }),
}));

vi.mock("../api/product-store-api", () => ({
    useAssignProductStore: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("../api/products-api", () => ({
    useCatalogMatch: () => ({ data: { matches: [] }, isLoading: false, isFetching: false }),
}));

describe("CatalogMatchDialog branch policy enforcement (Regression W3-B2)", () => {
    beforeEach(() => {
        mocks.canCreateProduct = false;
    });

    it("hides 'Tambah Produk Baru' when branch_can_create_product policy is false", () => {
        render(
            <CatalogMatchDialog
                open={true}
                onOpenChange={vi.fn()}
                onSelectNewProduct={vi.fn()}
            />
        );

        expect(screen.queryByRole("button", { name: /Tambah Produk Baru/i })).not.toBeInTheDocument();
    });

    it("shows 'Tambah Produk Baru' and forwards trimmed query when policy allows", () => {
        mocks.canCreateProduct = true;
        const onSelectNewProduct = vi.fn();

        render(
            <CatalogMatchDialog
                open={true}
                onOpenChange={vi.fn()}
                onSelectNewProduct={onSelectNewProduct}
            />
        );

        const input = screen.getByPlaceholderText(/Indomie Goreng Spesial/i);
        fireEvent.change(input, { target: { value: "  Susu UHT 1L  " } });

        const createBtn = screen.getByRole("button", { name: /Tambah Produk Baru/i });
        fireEvent.click(createBtn);

        expect(onSelectNewProduct).toHaveBeenCalledWith("Susu UHT 1L");
    });
});
