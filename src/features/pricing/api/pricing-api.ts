import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiGetList, apiPost, apiPut } from "@/shared/api/api-client";
import { ENDPOINTS } from "@/shared/api/endpoints";
import { invalidatePricingQueries, invalidateProductMasterQueries } from "@/lib/cache-invalidation";
import { queryKeys } from "@/lib/query-keys";
import { useActiveStoreStore } from "@/stores/active-store-store";
import { applyOptimisticCostMappingMoves } from "../utils/pricing-calculator";
import type { Product } from "@/features/master/products/types";
import type { ApiResponse, PaginatedResponse } from "@/types/api";
import type {
    ApplyProductPricePayload,
    ApplyProductPriceResponseData,
    BulkCalculatePayload,
    BulkCalculateResponseData,
    CalculateProductPricePayload,
    CostMappingBoardData,
    ProductPriceLog,
    ProductPriceRecommendation,
    ProductRecommendationResponseData,
    RadarItem,
    RadarQueryParams,
    RadarSummaryResponseData,
    SyncCostMappingsPayload,
} from "../types";

export function useCostMappingBoard(
    params?: { lookback_days?: number; as_of_date?: string },
    enabled = true,
) {
    const activeStoreUid = useActiveStoreStore((s) => s.activeStoreUid);

    return useQuery<ApiResponse<CostMappingBoardData>>({
        queryKey: queryKeys.priceRecommendations.costMappings(
            activeStoreUid,
            params as Record<string, unknown> | undefined,
        ),
        queryFn: () =>
            apiGet<ApiResponse<CostMappingBoardData>>(
                ENDPOINTS.PRICE_RECOMMENDATIONS.COST_MAPPINGS,
                { params },
            ),
        placeholderData: keepPreviousData,
        enabled: enabled && Boolean(activeStoreUid),
    });
}

interface SyncCostMappingsContext {
    previousBoards: Array<
        [readonly unknown[], ApiResponse<CostMappingBoardData> | undefined]
    >;
}

export function useSyncCostMappings() {
    const queryClient = useQueryClient();
    const activeStoreUid = useActiveStoreStore((s) => s.activeStoreUid);

    return useMutation<
        ApiResponse<CostMappingBoardData>,
        Error,
        SyncCostMappingsPayload,
        SyncCostMappingsContext
    >({
        mutationFn: (payload) =>
            apiPut<ApiResponse<CostMappingBoardData>, SyncCostMappingsPayload>(
                ENDPOINTS.PRICE_RECOMMENDATIONS.COST_MAPPINGS,
                payload,
                payload.lookback_days
                    ? { params: { lookback_days: payload.lookback_days } }
                    : undefined,
            ),
        onMutate: async (payload) => {
            const costMappingPrefix = [
                "price-recommendations",
                "cost-mappings",
                activeStoreUid,
            ] as const;

            await queryClient.cancelQueries({ queryKey: costMappingPrefix });

            const previousBoards = queryClient.getQueriesData<
                ApiResponse<CostMappingBoardData>
            >({ queryKey: costMappingPrefix });

            queryClient.setQueriesData<ApiResponse<CostMappingBoardData>>(
                { queryKey: costMappingPrefix },
                (old) =>
                    old?.data
                        ? {
                              ...old,
                              data: applyOptimisticCostMappingMoves(
                                  old.data,
                                  payload.mappings,
                              ),
                          }
                        : old,
            );

            return { previousBoards };
        },
        onError: (_err, _payload, context) => {
            if (!context?.previousBoards) return;
            for (const [key, snapshot] of context.previousBoards) {
                queryClient.setQueryData(key, snapshot);
            }
        },
        onSuccess: (res, payload) => {
            if (
                res?.data &&
                Array.isArray(res.data.components) &&
                (!payload.lookback_days ||
                    res.data.lookback_days === payload.lookback_days)
            ) {
                const targetLookback =
                    payload.lookback_days ?? res.data.lookback_days;
                queryClient.setQueryData(
                    queryKeys.priceRecommendations.costMappings(activeStoreUid, {
                        lookback_days: targetLookback,
                    }),
                    res,
                );
            }

            // Refresh downstream pricing views without triggering a full-board refetch flicker
            queryClient.invalidateQueries({
                queryKey: ["price-recommendations", "summary"],
            });
            queryClient.invalidateQueries({
                queryKey: ["price-recommendations", "radar"],
            });
            queryClient.invalidateQueries({
                queryKey: ["price-recommendations", "detail"],
            });
            queryClient.invalidateQueries({
                queryKey: ["price-recommendations", "history"],
            });
        },
    });
}

export function useRadarPriceSummary(
    params?: { lookback_days?: number; as_of_date?: string },
    enabled = true,
) {
    const activeStoreUid = useActiveStoreStore((s) => s.activeStoreUid);

    return useQuery<ApiResponse<RadarSummaryResponseData>>({
        queryKey: queryKeys.priceRecommendations.summary(
            activeStoreUid,
            params as Record<string, unknown> | undefined,
        ),
        queryFn: () =>
            apiGet<ApiResponse<RadarSummaryResponseData>>(
                ENDPOINTS.PRICE_RECOMMENDATIONS.SUMMARY,
                { params },
            ),
        placeholderData: keepPreviousData,
        enabled: enabled && Boolean(activeStoreUid),
    });
}

export function useRadarPriceRecommendations(
    params?: RadarQueryParams,
    enabled = true,
) {
    const activeStoreUid = useActiveStoreStore((s) => s.activeStoreUid);

    const queryParams: Record<string, string | number> = {};
    if (params?.page) {
        queryParams.page = params.page;
    }
    if (params?.per_page) {
        queryParams.per_page = params.per_page;
    }
    if (params?.action && params.action !== "all") {
        queryParams.action = params.action;
    }
    if (params?.search && params.search.trim()) {
        queryParams.search = params.search.trim();
    }
    if (params?.category_uid) {
        queryParams.category_uid = params.category_uid;
    }

    return useQuery<PaginatedResponse<RadarItem>>({
        queryKey: queryKeys.priceRecommendations.radar(activeStoreUid, queryParams),
        queryFn: () =>
            apiGetList<RadarItem>(
                ENDPOINTS.PRICE_RECOMMENDATIONS.LIST,
                queryParams,
            ),
        placeholderData: keepPreviousData,
        enabled: enabled && Boolean(activeStoreUid),
    });
}

export function useCalculateBulkPriceRecommendations(options?: {
    onProgress?: (processed: number, total: number) => void;
}) {
    const queryClient = useQueryClient();

    return useMutation<ApiResponse<BulkCalculateResponseData>, Error, BulkCalculatePayload>({
        mutationFn: async (payload) => {
            // If specific product_uids are given, run a single call (BE accepts up to 500 UIDs).
            if (payload.product_uids && payload.product_uids.length > 0) {
                return apiPost<ApiResponse<BulkCalculateResponseData>, BulkCalculatePayload>(
                    ENDPOINTS.PRICE_RECOMMENDATIONS.CALCULATE_BULK,
                    payload,
                );
            }

            const limit = Math.min(500, Math.max(1, payload.limit ?? 500));
            let offset = Math.max(0, payload.offset ?? 0);
            let totalRecalculated = 0;
            let lastRes: ApiResponse<BulkCalculateResponseData> | null = null;
            let hasMore = true;

            const MAX_BULK_PAGES = 100;
            let iterations = 0;

            while (hasMore && iterations < MAX_BULK_PAGES) {
                iterations += 1;
                const res = await apiPost<
                    ApiResponse<BulkCalculateResponseData>,
                    BulkCalculatePayload
                >(ENDPOINTS.PRICE_RECOMMENDATIONS.CALCULATE_BULK, {
                    ...payload,
                    limit,
                    offset,
                });

                lastRes = res;
                const chunk = res.data;
                totalRecalculated += Number(chunk?.recalculated_count ?? 0);
                options?.onProgress?.(
                    totalRecalculated,
                    Number(chunk?.total_products ?? totalRecalculated),
                );

                if (chunk?.has_more && chunk.next_offset !== null && chunk.next_offset > offset) {
                    offset = chunk.next_offset;
                } else {
                    hasMore = false;
                }
            }

            return {
                ...(lastRes ?? { status: "success" }),
                data: {
                    ...(lastRes?.data ?? {
                        total_products: totalRecalculated,
                        processed_offset: 0,
                        limit,
                        next_offset: null,
                        has_more: false,
                        summary: { increase: 0, decrease: 0, stable: 0, hold: 0 },
                    }),
                    recalculated_count: totalRecalculated,
                    has_more: false,
                    next_offset: null,
                },
            };
        },
        onSuccess: () => {
            invalidatePricingQueries(queryClient);
        },
    });
}

export function useProductPriceRecommendation(
    productUid: string,
    params?: { refresh?: boolean; lookback_days?: number },
    enabled = true,
) {
    const activeStoreUid = useActiveStoreStore((s) => s.activeStoreUid);

    return useQuery<ApiResponse<ProductRecommendationResponseData>>({
        queryKey: queryKeys.priceRecommendations.detail(
            activeStoreUid,
            productUid,
            params as Record<string, unknown> | undefined,
        ),
        queryFn: () =>
            apiGet<ApiResponse<ProductRecommendationResponseData>>(
                ENDPOINTS.PRICE_RECOMMENDATIONS.PRODUCT_DETAIL(productUid),
                { params },
            ),
        refetchOnWindowFocus: false,
        enabled: enabled && Boolean(productUid) && Boolean(activeStoreUid),
    });
}

export function useCalculateProductPrice(productUid: string) {
    const queryClient = useQueryClient();
    const activeStoreUid = useActiveStoreStore((s) => s.activeStoreUid);

    return useMutation<
        ApiResponse<ProductRecommendationResponseData>,
        Error,
        CalculateProductPricePayload
    >({
        mutationFn: (payload) =>
            apiPost<ApiResponse<ProductRecommendationResponseData>, CalculateProductPricePayload>(
                ENDPOINTS.PRICE_RECOMMENDATIONS.PRODUCT_CALCULATE(productUid),
                payload,
            ),
        onSuccess: (res) => {
            queryClient.setQueryData(
                queryKeys.priceRecommendations.detail(activeStoreUid, productUid),
                res,
            );
            queryClient.invalidateQueries({
                queryKey: ["price-recommendations", "summary"],
            });
            queryClient.invalidateQueries({
                queryKey: ["price-recommendations", "radar"],
            });
            queryClient.invalidateQueries({
                queryKey: ["price-recommendations", "history", activeStoreUid, productUid],
            });
        },
    });
}

export function useApplyProductPrice(productUid: string) {
    const queryClient = useQueryClient();
    const activeStoreUid = useActiveStoreStore((s) => s.activeStoreUid);

    return useMutation<
        ApiResponse<ApplyProductPriceResponseData>,
        Error,
        ApplyProductPricePayload
    >({
        mutationFn: (payload) =>
            apiPost<ApiResponse<ApplyProductPriceResponseData>, ApplyProductPricePayload>(
                ENDPOINTS.PRICE_RECOMMENDATIONS.PRODUCT_APPLY(productUid),
                payload,
            ),
        onSuccess: (res) => {
            if (res?.data?.recommendation) {
                queryClient.setQueryData<ApiResponse<ProductRecommendationResponseData>>(
                    queryKeys.priceRecommendations.detail(activeStoreUid, productUid),
                    (prev) => ({
                        ...(prev ?? { status: "success" }),
                        data: {
                            recommendation: res.data.recommendation,
                            cache_hit: false,
                        },
                    }),
                );
            }
            queryClient.invalidateQueries({
                queryKey: ["price-recommendations", "summary"],
            });
            queryClient.invalidateQueries({
                queryKey: ["price-recommendations", "radar"],
            });
            queryClient.invalidateQueries({
                queryKey: ["price-recommendations", "history", activeStoreUid, productUid],
            });
            queryClient.invalidateQueries({
                queryKey: ["price-recommendations", "price-logs", activeStoreUid, productUid],
            });
            invalidateProductMasterQueries(queryClient);
        },
    });
}

export function usePricingProductInfo(productUid: string, enabled = true) {
    const activeStoreUid = useActiveStoreStore((s) => s.activeStoreUid);

    return useQuery<ApiResponse<Product>>({
        queryKey: [...queryKeys.products.detail(productUid), activeStoreUid],
        queryFn: () => apiGet<ApiResponse<Product>>(ENDPOINTS.PRODUCTS.DETAIL(productUid)),
        enabled: enabled && Boolean(productUid) && Boolean(activeStoreUid),
    });
}

export function useProductPriceHistory(
    productUid: string,
    params?: { page?: number; per_page?: number },
    enabled = true,
) {
    const activeStoreUid = useActiveStoreStore((s) => s.activeStoreUid);

    return useQuery<PaginatedResponse<ProductPriceRecommendation>>({
        queryKey: queryKeys.priceRecommendations.history(
            activeStoreUid,
            productUid,
            params as Record<string, unknown> | undefined,
        ),
        queryFn: () =>
            apiGetList<ProductPriceRecommendation>(
                ENDPOINTS.PRICE_RECOMMENDATIONS.PRODUCT_HISTORY(productUid),
                params,
            ),
        placeholderData: keepPreviousData,
        enabled: enabled && Boolean(productUid) && Boolean(activeStoreUid),
    });
}

export function useProductPriceLogs(
    productUid: string,
    params?: { page?: number; per_page?: number },
    enabled = true,
) {
    const activeStoreUid = useActiveStoreStore((s) => s.activeStoreUid);

    return useQuery<PaginatedResponse<ProductPriceLog>>({
        queryKey: queryKeys.priceRecommendations.priceLogs(
            activeStoreUid,
            productUid,
            params as Record<string, unknown> | undefined,
        ),
        queryFn: () =>
            apiGetList<ProductPriceLog>(
                ENDPOINTS.PRODUCTS.ITEM_PRICE_LOGS(productUid),
                params,
            ),
        placeholderData: keepPreviousData,
        enabled: enabled && Boolean(productUid) && Boolean(activeStoreUid),
    });
}
