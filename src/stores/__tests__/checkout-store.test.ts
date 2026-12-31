import { beforeEach, describe, expect, it } from "vitest";
import { useCheckoutStore } from "../checkout-store";
import type { CartItem, HoldTransaction } from "@/features/checkout/types";
import type { Member } from "@/features/master/members/types";
import type { Product } from "@/features/master/products/types";

function makeCartItem(overrides: Partial<CartItem> = {}): CartItem {
    return {
        product_uid: "p-1",
        name: "Produk A",
        price: 10000,
        qty: 1,
        stock: 20,
        barcode: "123",
        is_jasa: false,
        ...overrides,
    };
}

describe("useCheckoutStore", () => {
    beforeEach(() => {
        sessionStorage.clear();
        useCheckoutStore.getState().clearCart();
        useCheckoutStore.getState().clearHoldList();
    });

    it("adds items, merges duplicate product_uid qty, and updates qty/price/stock", () => {
        const store = useCheckoutStore.getState();
        store.addItem(makeCartItem({ qty: 2, stock: 20 }));
        store.addItem(
            makeCartItem({
                qty: 3,
                stock: 18,
                batches: [{ batch_number: "B1", current_stock: 18 }],
            })
        );

        const state = useCheckoutStore.getState();
        expect(state.cart).toHaveLength(1);
        expect(state.cart[0].qty).toBe(5);
        expect(state.cart[0].stock).toBe(18);
        expect(state.cart[0].batches).toHaveLength(1);

        state.updateItemQty("p-1", 4);
        state.updateItemPrice("p-1", 12000);
        expect(useCheckoutStore.getState().cart[0]).toMatchObject({ qty: 4, price: 12000 });

        const map = new Map<string, Product>([
            [
                "p-1",
                {
                    uid: "p-1",
                    nama: "Produk A",
                    stok: 11,
                    batches: [{ batch_number: "B2", current_stock: 11 }],
                } as Product,
            ],
        ]);
        useCheckoutStore.getState().syncCartProducts(map);
        expect(useCheckoutStore.getState().cart[0].stock).toBe(11);
        expect(useCheckoutStore.getState().cart[0].batches?.[0].batch_number).toBe("B2");

        useCheckoutStore.getState().removeItem("p-1");
        expect(useCheckoutStore.getState().cart).toHaveLength(0);
    });

    it("clears cart, member, discount, and namaTransaksi cleanly", () => {
        const store = useCheckoutStore.getState();
        store.addItem(makeCartItem());
        store.setSelectedMember({ uid: "m-1", nama: "Budi" } as Member);
        store.setDiscountType("percent");
        store.setDiscountValue(15);
        store.setNamaTransaksi("Meja 3");

        useCheckoutStore.getState().clearCart();
        const state = useCheckoutStore.getState();
        expect(state.cart).toEqual([]);
        expect(state.selectedMember).toBeNull();
        expect(state.discountType).toBe("nominal");
        expect(state.discountValue).toBe(0);
        expect(state.namaTransaksi).toBe("");
    });

    it("manages holdList add, remove, and clear operations", () => {
        const hold: HoldTransaction = {
            uid: "h-1",
            nama_transaksi: "Antrean 1",
            items_count: 2,
            subtotal: 20000,
            discountType: "percent",
            discountValue: 10,
            created_at: "2026-12-30T10:00:00Z",
            items: [makeCartItem({ qty: 2 })],
            member: null,
        };
        useCheckoutStore.getState().addHoldTransaction(hold);
        expect(useCheckoutStore.getState().holdList).toHaveLength(1);

        useCheckoutStore.getState().removeHoldTransaction("h-1");
        expect(useCheckoutStore.getState().holdList).toHaveLength(0);

        useCheckoutStore.getState().addHoldTransaction(hold);
        useCheckoutStore.getState().clearHoldList();
        expect(useCheckoutStore.getState().holdList).toHaveLength(0);
    });

    it("sanitizes tutorial-mock entries during persist rehydration", async () => {
        sessionStorage.setItem(
            "checkout-storage",
            JSON.stringify({
                state: {
                    cart: [
                        makeCartItem({ product_uid: "tutorial-mock-1" }),
                        makeCartItem({ product_uid: "real-1" }),
                    ],
                    holdList: [
                        { uid: "tutorial-mock-hold", nama_transaksi: "Mock", items_count: 1, subtotal: 1000, created_at: "", items: [] },
                        { uid: "real-hold", nama_transaksi: "Real", items_count: 1, subtotal: 1000, created_at: "", items: [] },
                    ],
                    selectedMember: { uid: "tutorial-mock-member", nama: "Demo" },
                    discountType: "nominal",
                    discountValue: 0,
                    namaTransaksi: "Meja 5 - Budi",
                },
                version: 0,
            })
        );

        await useCheckoutStore.persist.rehydrate();
        const state = useCheckoutStore.getState();
        expect(state.cart.map((i) => i.product_uid)).toEqual(["real-1"]);
        expect(state.holdList.map((h) => h.uid)).toEqual(["real-hold"]);
        expect(state.selectedMember).toBeNull();
        expect(state.namaTransaksi).toBe("");
    });
});
