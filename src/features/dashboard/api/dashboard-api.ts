import { queryKeys } from "@/lib/query-keys";
import { apiGetData, apiGetList } from "@/shared/api/api-client";
import { useQuery } from "@tanstack/react-query";
import type { PaginatedResponse } from "@/types/api";
import type { DashboardSummary, DashboardSummaryParams, Sale, SalesHistoryItem, JasaVsProductData } from "../types";

export function useDashboardSummary(
    params?: DashboardSummaryParams,
    options?: { enabled?: boolean }
) {
    return useQuery<DashboardSummary>({
        queryKey: [...queryKeys.dashboard.summary(), params],
        queryFn: () => apiGetData<DashboardSummary>("/v1/reports/summary", { params }),
        enabled: options?.enabled ?? true,
    });
}

export function useSalesHistory(
    params?: DashboardSummaryParams,
    options?: { enabled?: boolean }
) {
    return useQuery<SalesHistoryItem[]>({
        queryKey: [...queryKeys.dashboard.summary(), "history", params],
        queryFn: async () => {
            try {
                return await apiGetData<SalesHistoryItem[]>("/v1/reports/chart-histories", { params });
            } catch {
                console.warn("API /v1/reports/chart-histories not implemented yet. Using frontend fallback.");
                return [];
            }
        },
        enabled: options?.enabled ?? true,
    });
}

export function useJasaVsProduct(
    params?: DashboardSummaryParams,
    options?: { enabled?: boolean }
) {
    return useQuery<JasaVsProductData>({
        queryKey: [...queryKeys.reports.all, "jasaVsProduct", params?.from, params?.to],
        queryFn: () => apiGetData<JasaVsProductData>("/v1/reports/sales/jasa-vs-product", { params }),
        enabled: options?.enabled ?? true,
    });
}

export function useTransactions(
    params?: DashboardSummaryParams & { sort_by?: string; sort_order?: "asc" | "desc" },
    options?: { enabled?: boolean }
) {
    return useQuery<PaginatedResponse<Sale>>({
        queryKey: [...queryKeys.transactions.all, "list", params],
        queryFn: () => apiGetList<Sale>("/v1/transactions", params),
        enabled: options?.enabled ?? true,
    });
}
