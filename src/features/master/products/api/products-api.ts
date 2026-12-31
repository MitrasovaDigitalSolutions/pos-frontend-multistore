import { queryKeys } from "@/lib/query-keys";
import { invalidateProductMasterQueries } from "@/lib/cache-invalidation";
import {
    apiDelete,
    apiGet,
    apiGetList,
    apiPatch,
    apiPost,
} from "@/shared/api/api-client";
import type { ApiResponse, PaginatedResponse, PaginationParams } from "@/types/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Product } from "../types";

export interface CatalogMatchItem {
    uid: string;
    nama: string;
    barcode: string | null;
    harga_jual?: number | null;
    harga_beli?: number | null;
    category?: string | null;
    brand?: string | null;
    similarity: number;
}

export interface CatalogMatchResponse {
    query: string;
    threshold: number;
    matches: CatalogMatchItem[];
}

export function useCatalogMatch(nama: string, options?: { threshold?: number; limit?: number; enabled?: boolean }) {
    const threshold = options?.threshold ?? 0.4;
    const limit = options?.limit ?? 3;
    const enabled = options?.enabled ?? (!!nama && nama.trim().length >= 1);

    return useQuery<CatalogMatchResponse>({
        queryKey: ["products", "catalog-match", nama, threshold, limit],
        queryFn: () =>
            apiGet<CatalogMatchResponse>("/v1/products/catalog/match", {
                params: {
                    nama: nama.trim(),
                    threshold,
                    limit,
                },
            }),
        enabled,
    });
}

export function useProducts(
    params?: PaginationParams & {
        status?: string;
        category_uid?: string;
        brand_uid?: string;
        is_jasa?: string;
        is_raw_material?: string;
        include_archived?: boolean | number | string;
        has_bom?: boolean | number | string;
    },
    options?: { enabled?: boolean }
) {
    return useQuery<PaginatedResponse<Product>>({
        queryKey: [...queryKeys.products.list(), params],
        queryFn: () => apiGetList<Product>("/v1/products", params),
        enabled: options?.enabled ?? true,
    });
}

export function useCreateProduct() {
    const queryClient = useQueryClient();
    return useMutation<ApiResponse<Product>, Error, FormData>({
        mutationFn: (newProduct) =>
            apiPost<ApiResponse<Product>, FormData>(
                "/v1/products",
                newProduct,
            ),
        onSuccess: () => {
            invalidateProductMasterQueries(queryClient);
        },
    });
}

export function useUpdateProduct() {
    const queryClient = useQueryClient();
    return useMutation<
        ApiResponse<Product>,
        Error,
        { uid: string; data: FormData }
    >({
        mutationFn: ({ uid, data }) =>
            apiPost<ApiResponse<Product>, FormData>(
                `/v1/products/${uid}`,
                data,
            ),
        onSuccess: () => {
            invalidateProductMasterQueries(queryClient);
        },
    });
}

export function useToggleProductStatus() {
    const queryClient = useQueryClient();
    return useMutation<
        ApiResponse<Product>,
        Error,
        { uid: string; status: "active" | "inactive" }
    >({
        mutationFn: ({ uid, status }) =>
            apiPatch<ApiResponse<Product>, { status: "active" | "inactive" }>(
                `/v1/products/${uid}/status`,
                { status },
            ),
        onSuccess: () => {
            invalidateProductMasterQueries(queryClient);
        },
    });
}

export function useUnarchiveProduct() {
    const queryClient = useQueryClient();
    return useMutation<
        ApiResponse<Product>,
        Error,
        { uid: string; barcode?: string }
    >({
        mutationFn: ({ uid, barcode }) =>
            apiPost<ApiResponse<Product>, { barcode?: string }>(
                `/v1/products/${uid}/unarchive`,
                barcode !== undefined ? { barcode } : {},
            ),
        onSuccess: () => {
            invalidateProductMasterQueries(queryClient);
        },
    });
}

export function useDeleteProduct() {
    const queryClient = useQueryClient();
    return useMutation<ApiResponse<void>, Error, string>({
        mutationFn: (uid) => apiDelete<ApiResponse<void>>(`/v1/products/${uid}`),
        onSuccess: () => {
            invalidateProductMasterQueries(queryClient);
        },
    });
}
