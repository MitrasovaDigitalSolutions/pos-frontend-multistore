"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Product } from "@/features/master/products/types";
import { lookupProductByBarcode } from "@/features/purchase/api/purchase-api";
import type { Production } from "../types";

interface ProductSyncTarget {
    uid: string;
    query: string;
    isRawMaterial: boolean;
}

const EMPTY_PRODUCTS: Product[] = [];

/**
 * Fetches live store-scoped `Product` snapshots (`stok`, `harga_jual`, `harga_beli`,
 * `harga_beli_avg`) for every material and output in a `Production` record.
 *
 * Uses `GET /v1/products/barcode/{query}` (`lookupProductByBarcode`) because the backend
 * overlays `product_stores` for the active `X-Store-UID` on that endpoint, whereas
 * `GET /v1/productions/:id` and `GET /v1/products/:uid` return global `products` defaults.
 */
export function useSyncProductionStoreProducts(
    production?: Production | null,
    enabled = true,
): Product[] {
    const syncTargets = useMemo<ProductSyncTarget[]>(() => {
        if (!production) return [];

        const map = new Map<string, ProductSyncTarget>();

        for (const m of production.materials || []) {
            if (!m.product_uid || map.has(m.product_uid)) continue;
            const query = m.product?.barcode?.trim() || m.product?.nama?.trim() || "";
            if (query) {
                map.set(m.product_uid, {
                    uid: m.product_uid,
                    query,
                    isRawMaterial: true,
                });
            }
        }

        for (const o of production.outputs || []) {
            if (!o.product_uid || map.has(o.product_uid)) continue;
            const query = o.product?.barcode?.trim() || o.product?.nama?.trim() || "";
            if (query) {
                map.set(o.product_uid, {
                    uid: o.product_uid,
                    query,
                    isRawMaterial: false,
                });
            }
        }

        return Array.from(map.values());
    }, [production]);

    const targetUids = useMemo(
        () => syncTargets.map((t) => t.uid),
        [syncTargets],
    );

    const { data: liveStoreProducts } = useQuery<Product[]>({
        queryKey: ["products", "production-store-sync", production?.uid, targetUids],
        queryFn: async () => {
            const results = await Promise.allSettled(
                syncTargets.map(async (target) => {
                    const list = await lookupProductByBarcode(target.query, {
                        is_raw_material: target.isRawMaterial ? 1 : 0,
                        is_jasa: 0,
                    });
                    return (
                        list.find((p) => p.uid === target.uid) ??
                        (list.length === 1 ? list[0] : undefined)
                    );
                }),
            );

            const resolved: Product[] = [];
            for (const res of results) {
                if (res.status === "fulfilled" && res.value) {
                    resolved.push(res.value);
                }
            }
            return resolved;
        },
        enabled: Boolean(enabled && production?.uid && syncTargets.length > 0),
        staleTime: 0,
    });

    return liveStoreProducts ?? EMPTY_PRODUCTS;
}
