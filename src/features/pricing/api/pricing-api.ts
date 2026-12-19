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
    RadarQueryParams,
    RadarResponseData,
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

export function useRadarPriceRecommendations(
    params?: RadarQueryParams,
    enabled = true,
) {
    const activeStoreUid = useActiveStoreStore((s) => s.activeStoreUid);

    const queryParams: Record<string, string> = {};
    if (params?.action && params.action !== "all") {
        queryParams.action = params.action;
    }
    if (params?.search && params.search.trim()) {
        queryParams.search = params.search.trim();
    }

    return useQuery<ApiResponse<RadarResponseData>>({
        queryKey: queryKeys.priceRecommendations.radar(activeStoreUid, queryParams),
        queryFn: () =>
            apiGet<ApiResponse<RadarResponseData>>(
                ENDPOINTS.PRICE_RECOMMENDATIONS.LIST,
                { params: queryParams },
            ),
        placeholderData: keepPreviousData,
        enabled: enabled && Boolean(activeStoreUid),
    });
}

export function useCalculateBulkPriceRecommendations() {
    const queryClient = useQueryClient();

    return useMutation<ApiResponse<BulkCalculateResponseData>, Error, BulkCalculatePayload>({
        mutationFn: (payload) =>
            apiPost<ApiResponse<BulkCalculateResponseData>, BulkCalculatePayload>(
                ENDPOINTS.PRICE_RECOMMENDATIONS.CALCULATE_BULK,
                payload,
            ),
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
            invalidatePricingQueries(queryClient);
        },
    });
}

export function useApplyProductPrice(productUid: string) {
    const queryClient = useQueryClient();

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
        onSuccess: () => {
            invalidatePricingQueries(queryClient);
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
