import { beforeEach, describe, expect, it } from "vitest";
import { db, getDb } from "@/lib/db";
import { useActiveStoreStore } from "@/stores/active-store-store";
import { productLocalRepository } from "../services/product-local-repository";
import type { Product } from "@/features/master/products/types";

function makeProduct(overrides: Partial<Product>): Product {
    return {
        uid: "p-1",
        nama: "Air Mineral",
        barcode: "111111",
        harga: 5000,
        stok: 10,
        status: "active",
        is_raw_material: false,
        is_jasa: false,
        ...overrides,
    } as Product;
}

describe("Dexie per-store isolation & productLocalRepository", () => {
    beforeEach(async () => {
        productLocalRepository.invalidateCache();
        useActiveStoreStore.getState().setActiveStore("store-iso-a");
        await getDb("store-iso-a").products.clear();
        await getDb("store-iso-b").products.clear();
    });

    it("isolates IndexedDB records strictly per store UID", async () => {
        await getDb("store-iso-a").products.put(makeProduct({ uid: "only-a", nama: "Produk A" }));
        await getDb("store-iso-b").products.put(makeProduct({ uid: "only-b", nama: "Produk B" }));

        useActiveStoreStore.getState().setActiveStore("store-iso-a");
        expect(await db.products.get("only-a")).toBeDefined();
        expect(await db.products.get("only-b")).toBeUndefined();

        useActiveStoreStore.getState().setActiveStore("store-iso-b");
        expect(await db.products.get("only-b")).toBeDefined();
        expect(await db.products.get("only-a")).toBeUndefined();
    });

    it("supports barcode, name, batch number, and partial lookups while excluding raw/inactive", async () => {
        await db.products.bulkPut([
            makeProduct({
                uid: "p-active",
                nama: "Paracetamol 500mg",
                barcode: "MED-PARA-500",
                batches: [{ batch_number: "BTH-20261201-XY99", current_stock: 5 }],
                category: { uid: "cat-obat", nama: "Obat" } as Product["category"],
                brand: { uid: "br-kf", nama: "Kimia Farma" } as Product["brand"],
            }),
            makeProduct({ uid: "p-raw", nama: "Tepung Mentah", barcode: "RAW-01", is_raw_material: true }),
            makeProduct({ uid: "p-inact", nama: "Produk Lama", barcode: "OLD-01", status: "inactive" }),
        ]);

        expect(await productLocalRepository.lookupBarcodeLocal("")).toBeNull();
        expect((await productLocalRepository.lookupBarcodeLocal("med-para-500"))?.uid).toBe("p-active");
        expect((await productLocalRepository.lookupBarcodeLocal("paracetamol 500mg"))?.uid).toBe("p-active");
        expect((await productLocalRepository.lookupBarcodeLocal("bth-20261201-xy99"))?.uid).toBe("p-active");
        expect((await productLocalRepository.lookupBarcodeLocal("cetamol"))?.uid).toBe("p-active");
        expect(await productLocalRepository.lookupBarcodeLocal("RAW-01")).toBeNull();
        expect(await productLocalRepository.lookupBarcodeLocal("OLD-01")).toBeNull();
    });

    it("supports fast autocomplete suggestions with limit and min-length guard", async () => {
        const list = Array.from({ length: 12 }, (_, i) =>
            makeProduct({ uid: `s-${i}`, nama: `Kopi Susu ${i}`, barcode: `KOPI-${i}`, merek: "Kapal" })
        );
        await db.products.bulkPut(list);

        expect(await productLocalRepository.searchSuggestionsLocal("k", 5)).toEqual([]);
        const matched = await productLocalRepository.searchSuggestionsLocal("kopi susu", 4);
        expect(matched).toHaveLength(4);
        expect((await productLocalRepository.searchSuggestionsLocal("kapal", 3))).toHaveLength(3);
    });

    it("paginates, filters (category, brand, stock), sorts, and caches distinct categories/brands", async () => {
        await db.products.bulkPut([
            makeProduct({
                uid: "p-low",
                nama: "Beta Low",
                harga: 20000,
                stok: 3,
                category_uid: "c1",
                category: { uid: "c1", nama: "Minuman" } as Product["category"],
                brand_uid: "b1",
                brand: { uid: "b1", nama: "Aqua" } as Product["brand"],
            }),
            makeProduct({
                uid: "p-empty",
                nama: "Alpha Empty",
                harga: 10000,
                stok: 0,
                category_uid: "c1",
                category: { uid: "c1", nama: "Minuman" } as Product["category"],
            }),
            makeProduct({
                uid: "p-jasa",
                nama: "Gamma Jasa",
                harga: 50000,
                stok: 0,
                is_jasa: true,
                category_uid: "c2",
                category: { uid: "c2", nama: "Layanan" } as Product["category"],
            }),
        ]);

        const available = await productLocalRepository.getPaginatedProductsLocal({ stock: "available" });
        expect(available.items.map((i) => i.uid).sort()).toEqual(["p-jasa", "p-low"]);

        const low = await productLocalRepository.getPaginatedProductsLocal({ stock: "low" });
        expect(low.items.map((i) => i.uid)).toEqual(["p-low"]);

        const empty = await productLocalRepository.getPaginatedProductsLocal({ stock: "empty" });
        expect(empty.items.map((i) => i.uid)).toEqual(["p-empty"]);

        const sortedPrice = await productLocalRepository.getPaginatedProductsLocal({
            sortBy: "harga",
            sortOrder: "desc",
            page: 1,
            perPage: 2,
        });
        expect(sortedPrice.items.map((i) => i.uid)).toEqual(["p-jasa", "p-low"]);
        expect(sortedPrice.total).toBe(3);
        expect(sortedPrice.totalPages).toBe(2);

        const distinct = await productLocalRepository.getDistinctCategoriesAndBrands();
        expect(distinct.categories).toHaveLength(2);
        expect(distinct.brands).toHaveLength(1);
    });
});
