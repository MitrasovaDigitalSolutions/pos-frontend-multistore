import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { apiDelete, apiGetData, apiGetList, apiPost, apiPut } from "@/shared/api/api-client";
import { ENDPOINTS } from "@/shared/api/endpoints";
import { queryKeys } from "@/lib/query-keys";
import { invalidateSupplierQueries } from "@/lib/cache-invalidation";
import type { ApiResponse, PaginatedResponse, PaginationParams } from "@/types/api";
import type { SupplierSale, SupplierSaleItem } from "../types";
import type { SupplierSalesInput, SupplierSalesItemInput } from "../schemas/supplier-sales-schema";

export interface OptimisticSaleProduct {
    uid: string;
    nama: string;
    barcode?: string | null;
    satuan?: string | null;
    harga_beli?: number | null;
}

export interface AddSupplierSaleItemVariables {
    uid: string;
    data: SupplierSalesItemInput;
    optimisticProduct?: OptimisticSaleProduct;
}

const activeItemMutations = new Map<string, number>();

function beginItemMutation(uid: string): void {
    activeItemMutations.set(uid, (activeItemMutations.get(uid) ?? 0) + 1);
}

function endItemMutation(uid: string): boolean {
    const next = Math.max(0, (activeItemMutations.get(uid) ?? 1) - 1);
    if (next === 0) {
        activeItemMutations.delete(uid);
        return true;
    }
    activeItemMutations.set(uid, next);
    return false;
}

function isPaginatedSales(value: unknown): value is PaginatedResponse<SupplierSale> {
    return (
        typeof value === "object" &&
        value !== null &&
        "data" in value &&
        Array.isArray((value as PaginatedResponse<SupplierSale>).data)
    );
}

function patchSaleItemsInCaches(
    queryClient: QueryClient,
    uid: string,
    updater: (items: SupplierSaleItem[]) => SupplierSaleItem[]
): void {
    queryClient.setQueryData<SupplierSale>(queryKeys.supplierSales.detail(uid), (old) => {
        if (!old) return old;
        const currentItems = old.items ?? [];
        return {
            ...old,
            items: updater(currentItems),
        };
    });

    queryClient.setQueriesData<unknown>(
        { queryKey: queryKeys.supplierSales.all },
        (old: unknown) => {
            if (!old) return old;
            if (isPaginatedSales(old)) {
                return {
                    ...old,
                    data: old.data.map((sale) =>
                        sale.uid === uid
                            ? { ...sale, items: updater(sale.items ?? []) }
                            : sale
                    ),
                };
            }
            if (Array.isArray(old)) {
                return (old as SupplierSale[]).map((sale) =>
                    sale && typeof sale === "object" && sale.uid === uid
                        ? { ...sale, items: updater(sale.items ?? []) }
                        : sale
                );
            }
            return old;
        }
    );
}

function invalidateSaleItemCaches(queryClient: QueryClient, uid: string): void {
    void queryClient.invalidateQueries({ queryKey: queryKeys.supplierSales.detail(uid) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.supplierSales.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.requestTransfers.all });
}

export function useSupplierSales(params?: PaginationParams & { search?: string; supplier_uid?: string; status?: string }) {
    return useQuery<PaginatedResponse<SupplierSale>>({
        queryKey: [...queryKeys.supplierSales.all, params],
        queryFn: () => apiGetList<SupplierSale>(ENDPOINTS.SUPPLIER_SALES.LIST, params),
    });
}

export function useAllSupplierSales() {
    return useQuery<SupplierSale[]>({
        queryKey: [...queryKeys.supplierSales.all, "all"],
        queryFn: () => apiGetData<SupplierSale[]>(ENDPOINTS.SUPPLIER_SALES.ALL),
    });
}

export function useSupplierSaleDetail(uid: string, initialSale?: SupplierSale | null) {
    return useQuery<SupplierSale>({
        queryKey: queryKeys.supplierSales.detail(uid),
        queryFn: () => apiGetData<SupplierSale>(ENDPOINTS.SUPPLIER_SALES.DETAIL(uid)),
        enabled: !!uid,
        initialData: initialSale && initialSale.uid === uid ? initialSale : undefined,
        initialDataUpdatedAt: 0,
    });
}

export function useCreateSupplierSale() {
    const queryClient = useQueryClient();
    return useMutation<ApiResponse<SupplierSale>, Error, SupplierSalesInput>({
        mutationFn: (data) => apiPost<ApiResponse<SupplierSale>, SupplierSalesInput>(ENDPOINTS.SUPPLIER_SALES.CREATE, data),
        onSuccess: () => {
            invalidateSupplierQueries(queryClient);
        },
    });
}

export function useUpdateSupplierSale() {
    const queryClient = useQueryClient();
    return useMutation<ApiResponse<SupplierSale>, Error, { uid: string; data: Partial<SupplierSalesInput> }>({
        mutationFn: ({ uid, data }) => apiPut<ApiResponse<SupplierSale>, Partial<SupplierSalesInput>>(ENDPOINTS.SUPPLIER_SALES.UPDATE(uid), data),
        onSuccess: (_, variables) => {
            invalidateSupplierQueries(queryClient);
            queryClient.invalidateQueries({ queryKey: queryKeys.supplierSales.detail(variables.uid) });
        },
    });
}

interface DeleteSaleContext {
    snapshots: Array<[readonly unknown[], unknown]>;
}

export function useDeleteSupplierSale() {
    const queryClient = useQueryClient();
    return useMutation<ApiResponse<void>, Error, string, DeleteSaleContext>({
        mutationFn: (uid) => apiDelete<ApiResponse<void>>(ENDPOINTS.SUPPLIER_SALES.DELETE(uid)),
        onMutate: async (uid) => {
            await queryClient.cancelQueries({ queryKey: queryKeys.supplierSales.all });
            const snapshots = queryClient.getQueriesData<unknown>({
                queryKey: queryKeys.supplierSales.all,
            });

            queryClient.setQueriesData<unknown>(
                { queryKey: queryKeys.supplierSales.all },
                (old: unknown) => {
                    if (!old) return old;
                    if (isPaginatedSales(old)) {
                        const filtered = old.data.filter((s) => s.uid !== uid);
                        const removed = old.data.length - filtered.length;
                        return {
                            ...old,
                            data: filtered,
                            meta: old.meta
                                ? { ...old.meta, total: Math.max(0, old.meta.total - removed) }
                                : old.meta,
                        };
                    }
                    if (Array.isArray(old)) {
                        return (old as SupplierSale[]).filter((s) => s?.uid !== uid);
                    }
                    return old;
                }
            );

            return { snapshots };
        },
        onError: (_err, _uid, ctx) => {
            ctx?.snapshots.forEach(([key, data]) => {
                queryClient.setQueryData(key, data);
            });
        },
        onSettled: () => {
            invalidateSupplierQueries(queryClient);
        },
    });
}

export function useAddSupplierSaleItem() {
    const queryClient = useQueryClient();
    return useMutation<ApiResponse<SupplierSaleItem>, Error, AddSupplierSaleItemVariables>({
        mutationFn: ({ uid, data }) =>
            apiPost<ApiResponse<SupplierSaleItem>, SupplierSalesItemInput>(
                ENDPOINTS.SUPPLIER_SALES.ADD_ITEM(uid),
                data
            ),
        onMutate: async ({ uid, data, optimisticProduct }) => {
            beginItemMutation(uid);
            await queryClient.cancelQueries({ queryKey: queryKeys.supplierSales.detail(uid) });

            const optimisticItem: SupplierSaleItem = {
                uid: `optimistic-${data.product_uid}`,
                supplier_sales_uid: uid,
                product_uid: data.product_uid,
                harga_estimasi: data.harga_estimasi,
                product: optimisticProduct
                    ? {
                        uid: optimisticProduct.uid,
                        nama: optimisticProduct.nama,
                        barcode: optimisticProduct.barcode ?? null,
                        satuan: optimisticProduct.satuan ?? undefined,
                        harga_beli: optimisticProduct.harga_beli ?? undefined,
                    }
                    : undefined,
            };

            patchSaleItemsInCaches(queryClient, uid, (items) => {
                if (items.some((i) => i.product_uid === data.product_uid)) {
                    return items;
                }
                return [optimisticItem, ...items];
            });
        },
        onSuccess: (res, variables) => {
            const created = res?.data;
            if (!created) return;
            patchSaleItemsInCaches(queryClient, variables.uid, (items) =>
                items.map((item) =>
                    item.product_uid === variables.data.product_uid
                        ? {
                            ...item,
                            ...created,
                            product: created.product ?? item.product,
                        }
                        : item
                )
            );
        },
        onError: (_err, variables) => {
            patchSaleItemsInCaches(queryClient, variables.uid, (items) =>
                items.filter((item) => item.product_uid !== variables.data.product_uid)
            );
        },
        onSettled: (_data, _error, variables) => {
            if (endItemMutation(variables.uid)) {
                invalidateSaleItemCaches(queryClient, variables.uid);
            }
        },
    });
}

interface UpdateSaleItemContext {
    previousPrice: number | undefined;
}

export function useUpdateSupplierSaleItem() {
    const queryClient = useQueryClient();
    return useMutation<
        ApiResponse<SupplierSaleItem>,
        Error,
        { uid: string; productUid: string; data: SupplierSalesItemInput },
        UpdateSaleItemContext
    >({
        mutationFn: ({ uid, productUid, data }) =>
            apiPut<ApiResponse<SupplierSaleItem>, SupplierSalesItemInput>(
                ENDPOINTS.SUPPLIER_SALES.UPDATE_ITEM(uid, productUid),
                data
            ),
        onMutate: async ({ uid, productUid, data }) => {
            beginItemMutation(uid);
            await queryClient.cancelQueries({ queryKey: queryKeys.supplierSales.detail(uid) });

            const detail = queryClient.getQueryData<SupplierSale>(queryKeys.supplierSales.detail(uid));
            const previousPrice = detail?.items?.find((i) => i.product_uid === productUid)?.harga_estimasi;

            patchSaleItemsInCaches(queryClient, uid, (items) =>
                items.map((item) =>
                    item.product_uid === productUid
                        ? { ...item, harga_estimasi: data.harga_estimasi }
                        : item
                )
            );

            return { previousPrice };
        },
        onError: (_err, variables, ctx) => {
            if (ctx?.previousPrice === undefined) return;
            patchSaleItemsInCaches(queryClient, variables.uid, (items) =>
                items.map((item) =>
                    item.product_uid === variables.productUid
                        ? { ...item, harga_estimasi: ctx.previousPrice as number }
                        : item
                )
            );
        },
        onSettled: (_data, _error, variables) => {
            if (endItemMutation(variables.uid)) {
                invalidateSaleItemCaches(queryClient, variables.uid);
            }
        },
    });
}

interface RemoveSaleItemContext {
    removedItem: SupplierSaleItem | null;
    removedIndex: number;
}

export function useRemoveSupplierSaleItem() {
    const queryClient = useQueryClient();
    return useMutation<
        ApiResponse<void>,
        Error,
        { uid: string; productUid: string },
        RemoveSaleItemContext
    >({
        mutationFn: ({ uid, productUid }) =>
            apiDelete<ApiResponse<void>>(ENDPOINTS.SUPPLIER_SALES.REMOVE_ITEM(uid, productUid)),
        onMutate: async ({ uid, productUid }) => {
            beginItemMutation(uid);
            await queryClient.cancelQueries({ queryKey: queryKeys.supplierSales.detail(uid) });

            const detail = queryClient.getQueryData<SupplierSale>(queryKeys.supplierSales.detail(uid));
            const items = detail?.items ?? [];
            const removedIndex = items.findIndex((i) => i.product_uid === productUid);
            const removedItem = removedIndex >= 0 ? items[removedIndex] : null;

            patchSaleItemsInCaches(queryClient, uid, (current) =>
                current.filter((item) => item.product_uid !== productUid)
            );

            return { removedItem, removedIndex };
        },
        onError: (_err, variables, ctx) => {
            if (!ctx?.removedItem) return;
            const restored = ctx.removedItem;
            patchSaleItemsInCaches(queryClient, variables.uid, (current) => {
                if (current.some((i) => i.product_uid === restored.product_uid)) {
                    return current;
                }
                const next = [...current];
                const idx = Math.min(Math.max(0, ctx.removedIndex), next.length);
                next.splice(idx, 0, restored);
                return next;
            });
        },
        onSettled: (_data, _error, variables) => {
            if (endItemMutation(variables.uid)) {
                invalidateSaleItemCaches(queryClient, variables.uid);
            }
        },
    });
}
