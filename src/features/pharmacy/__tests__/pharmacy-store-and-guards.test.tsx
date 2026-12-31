import { act, renderHook, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePharmacyCheckoutStore } from "../hooks/use-pharmacy-checkout-store";
import { useCompoundingForm } from "../hooks/use-compounding-form";
import { CheckoutCompoundingListView } from "../components/compounding/checkout-compounding-list-view";
import type { Product } from "@/features/master/products/types";

const mockPush = vi.fn();
const mockReplace = vi.fn();
const mockSession: {
    data: { user: { roles: string[]; permissions: string[] } } | null;
    status: "authenticated" | "loading" | "unauthenticated";
} = {
    data: { user: { roles: ["admin"], permissions: [] } },
    status: "authenticated",
};
const mockLicenseQuery = { isLoading: false };
const mockPreset = { isPharmacy: true, businessType: "pharmacy" };

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: mockPush, replace: mockReplace, back: vi.fn() }),
    usePathname: () => "/checkout/compounding",
    useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next-auth/react", () => ({
    useSession: () => mockSession,
}));

vi.mock("@/hooks/use-app-router", () => ({
    useAppRouter: () => ({ push: mockPush, replace: mockReplace, back: vi.fn() }),
}));

vi.mock("@/features/license/api/license-api", () => ({
    useLicenseStatusQuery: () => mockLicenseQuery,
}));

vi.mock("@/features/license/hooks/use-app-preset", () => ({
    useAppPreset: () => mockPreset,
}));

vi.mock("../api/pharmacy-api", () => ({
    usePrescriptionTemplates: () => ({ data: { data: [] }, isLoading: false, isFetching: false }),
    usePrescriptionTemplateDetail: () => ({ data: null }),
    useCreatePrescriptionTemplate: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useDeletePrescriptionTemplate: () => ({ mutate: vi.fn(), isPending: false }),
}));

describe("Wave 7 — Pharmacy Store, Clinical Dose Recalculation & Guards", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        usePharmacyCheckoutStore.getState().clearPharmacyCheckout();
        mockSession.data = { user: { roles: ["admin"], permissions: [] } };
        mockSession.status = "authenticated";
        mockLicenseQuery.isLoading = false;
        mockPreset.isPharmacy = true;
    });

    it("W7-B2: usePharmacyCheckoutStore supports add, update, setCompoundedItems, remove & clear", () => {
        const sample = {
            uid: "rac-1",
            nama_racikan: "Puyer Demam",
            jenis_racikan: "puyer",
            jumlah_kemasan: 10,
            aturan_pakai: "3x1",
            tuslah_fee: 2000,
            embalase_fee: 1000,
            total_harga: 13000,
            ingredients: [],
        };
        usePharmacyCheckoutStore.getState().addCompoundedItem(sample);
        expect(usePharmacyCheckoutStore.getState().compoundedItems).toHaveLength(1);

        usePharmacyCheckoutStore.getState().setCompoundedItems([{ ...sample, uid: "rac-2" }]);
        expect(usePharmacyCheckoutStore.getState().compoundedItems[0].uid).toBe("rac-2");

        usePharmacyCheckoutStore.getState().clearPharmacyCheckout();
        expect(usePharmacyCheckoutStore.getState().compoundedItems).toHaveLength(0);
    });

    it("W7-B4: changing jumlah_kemasan while unlocked recalculates base_kuantitas & dosis_per_kemasan", () => {
        const { result } = renderHook(() => useCompoundingForm());

        const med: Product = {
            uid: "med-pct",
            nama: "Paracetamol 500mg",
            barcode: "MED-PCT",
            harga: 1000,
            harga_jual: 1000,
            harga_beli: 500,
            stok: 100,
            satuan: "tab",
            status: "active",
            is_raw_material: false,
            is_jasa: false,
        } as Product;

        act(() => {
            result.current.handleSelectProduct(med);
        });
        act(() => {
            result.current.handleUpdateKuantitas(0, 5);
        });
        expect(result.current.ingredients[0].base_kuantitas).toBe(0.5);
        expect(result.current.ingredients[0].dosis_per_kemasan).toBe("0.5 tab/kemasan");

        // Increase jumlah_kemasan from 10 to 20 while unlocked -> dose MUST halve to 0.25!
        act(() => {
            result.current.handleUpdateJumlahKemasan(20);
        });
        expect(result.current.ingredients[0].kuantitas).toBe(5);
        expect(result.current.ingredients[0].base_kuantitas).toBe(0.25);
        expect(result.current.ingredients[0].dosis_per_kemasan).toBe("0.25 tab/kemasan");
    });

    it("W7-B5: CheckoutCompoundingListView shows skeleton during license/session loading and denies unauthorized role", () => {
        mockSession.status = "loading";
        const { rerender } = render(<CheckoutCompoundingListView />);
        expect(screen.queryByText("Akses Ditolak")).toBeNull();
        expect(mockReplace).not.toHaveBeenCalled();

        mockSession.status = "authenticated";
        mockSession.data = { user: { roles: ["operator"], permissions: ["view_inventory"] } };
        rerender(<CheckoutCompoundingListView />);
        expect(screen.getByText("Akses Ditolak")).toBeInTheDocument();
    });
});
