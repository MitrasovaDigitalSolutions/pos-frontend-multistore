import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useProductFormDialog } from "../hooks/use-product-form-dialog";
import type { Product } from "../types";

const mocks = vi.hoisted(() => ({
    hasManufacturingLicense: true,
    createMutate: vi.fn(),
    updateMutate: vi.fn(),
}));

vi.mock("../api/products-api", () => ({
    useCreateProduct: () => ({ mutate: mocks.createMutate, isPending: false }),
    useUpdateProduct: () => ({ mutate: mocks.updateMutate, isPending: false }),
}));

vi.mock("@/stores/license-store", () => ({
    useHasManufacturingLicense: () => mocks.hasManufacturingLicense,
}));

vi.mock("@/features/master/categories/hooks/use-category-select", () => ({
    useCategorySelectConfig: () => ({ options: [] }),
}));

vi.mock("@/features/master/brands/hooks/use-brand-select", () => ({
    useBrandSelectConfig: () => ({ options: [] }),
}));

vi.mock("@/features/master/units/hooks/use-unit-select", () => ({
    useUnitSelectConfig: () => ({ options: [] }),
}));

function createWrapper() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    return function Wrapper({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
    };
}

describe("useProductFormDialog calculations & prefill", () => {
    beforeEach(() => {
        mocks.hasManufacturingLicense = true;
        vi.clearAllMocks();
    });

    it("prefills nama from initialName when creating a new product (Regression W3-B3)", () => {
        const { result } = renderHook(
            () =>
                useProductFormDialog({
                    open: true,
                    onOpenChange: vi.fn(),
                    editingProduct: null,
                    initialName: "Kopi Susu Arena",
                }),
            { wrapper: createWrapper() }
        );

        expect(result.current.methods.getValues("nama")).toBe("Kopi Susu Arena");
    });

    it("clears barcode when duplicating a product while preserving pricing fields", () => {
        const sourceProduct: Product = {
            uid: "prod-1",
            nama: "Air Mineral Dus",
            merek: "Aqua",
            barcode: "8991234567890",
            harga: 50000,
            harga_jual: 50000,
            harga_beli: 35000,
            margin: 42.86,
            stok: 25,
            is_grosir: true,
            harga_grosir: 42000,
            min_qty_grosir: 5,
            is_jasa: false,
            is_raw_material: false,
            status: "active",
            created_at: "2026-01-01T00:00:00Z",
            updated_at: "2026-01-01T00:00:00Z",
        };

        const { result } = renderHook(
            () =>
                useProductFormDialog({
                    open: true,
                    onOpenChange: vi.fn(),
                    editingProduct: null,
                    duplicateProduct: sourceProduct,
                }),
            { wrapper: createWrapper() }
        );

        expect(result.current.methods.getValues("nama")).toBe("Air Mineral Dus");
        expect(result.current.methods.getValues("barcode")).toBe("");
        expect(result.current.methods.getValues("harga_grosir_total")).toBe(210000);
    });

    it("computes margin, selling price, and wholesale unit/total auto-sync accurately", () => {
        const { result } = renderHook(
            () =>
                useProductFormDialog({
                    open: true,
                    onOpenChange: vi.fn(),
                    editingProduct: null,
                }),
            { wrapper: createWrapper() }
        );

        act(() => {
            result.current.methods.setValue("harga_beli", 40000);
            result.current.methods.setValue("harga", 50000);
            result.current.handleHargaChange(50000);
        });
        expect(result.current.methods.getValues("margin")).toBe(25);

        act(() => {
            result.current.methods.setValue("margin", 50);
            result.current.handleMarginChange(50);
        });
        expect(result.current.methods.getValues("harga")).toBe(60000);

        act(() => {
            result.current.methods.setValue("harga_beli", 50000);
            result.current.handleHargaBeliChange(50000);
        });
        expect(result.current.methods.getValues("margin")).toBe(20);

        act(() => {
            result.current.methods.setValue("min_qty_grosir", 5);
            result.current.methods.setValue("harga_grosir", 42000);
            result.current.handleHargaGrosirChange(42000);
        });
        expect(result.current.methods.getValues("harga_grosir_total")).toBe(210000);

        act(() => {
            result.current.methods.setValue("min_qty_grosir", 10);
            result.current.handleMinQtyGrosirChange(10);
        });
        expect(result.current.methods.getValues("harga_grosir_total")).toBe(420000);

        act(() => {
            result.current.methods.setValue("harga_grosir_total", 400000);
            result.current.handleHargaGrosirTotalChange(400000);
        });
        expect(result.current.methods.getValues("harga_grosir")).toBe(40000);
    });

    it("handles product type changes and blocks raw_material when manufacturing license is off", () => {
        mocks.hasManufacturingLicense = false;

        const { result } = renderHook(
            () =>
                useProductFormDialog({
                    open: true,
                    onOpenChange: vi.fn(),
                    editingProduct: null,
                }),
            { wrapper: createWrapper() }
        );

        act(() => {
            result.current.methods.setValue("stok", 10);
            result.current.methods.setValue("harga_beli", 15000);
            result.current.methods.setValue("margin", 20);
            result.current.methods.setValue("is_grosir", true);
            result.current.handleProductTypeChange("jasa");
        });
        expect(result.current.methods.getValues("is_jasa")).toBe(true);
        expect(result.current.methods.getValues("stok")).toBe(0);
        expect(result.current.methods.getValues("harga_beli")).toBe(0);
        expect(result.current.methods.getValues("margin")).toBe(0);
        expect(result.current.methods.getValues("is_grosir")).toBe(false);

        act(() => {
            result.current.handleProductTypeChange("raw_material");
        });
        expect(result.current.methods.getValues("product_type")).toBe("finished_good");
        expect(result.current.methods.getValues("is_raw_material")).toBe(false);
    });
});
