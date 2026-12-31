"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { AccessDeniedState } from "@/components/ui/access-denied-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { hasPermission, hasRole } from "@/constants/roles";
import { ROUTES } from "@/constants/routes";
import { useAppRouter } from "@/hooks/use-app-router";
import { useBranchPolicy } from "@/hooks/use-branch-policy";
import { formatToReadableDate } from "@/lib/date-utils";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { getErrorMessage } from "@/shared/errors/api-error";
import {
    IconArrowLeft,
    IconChartLine,
    IconPackage,
    IconRefresh,
    IconTag,
} from "@tabler/icons-react";
import { InfoTooltip } from "../shared/info-tooltip";
import {
    useApplyProductPrice,
    useCalculateProductPrice,
    usePricingProductInfo,
    useProductPriceRecommendation,
} from "../../api/pricing-api";
import type {
    ApplyProductPricePayload,
    CalculateProductPricePayload,
} from "../../types";
import { formatSignedRupiah } from "../../utils/pricing-calculator";
import { CostLayersBreakdownCard } from "./cost-layers-breakdown-card";
import { PricingDecisionCard } from "./pricing-decision-card";
import { PricingTrendHistoryTab } from "./pricing-trend-history-tab";
import { PricingWarningsBanner } from "./pricing-warnings-banner";

interface ProductPricingWorkspaceProps {
    productUid: string;
}

type WorkspaceTab = "simulation" | "history";

export function ProductPricingWorkspace({
    productUid,
}: ProductPricingWorkspaceProps) {
    const router = useAppRouter();
    const { data: session, status } = useSession();
    const userRoles = session?.user?.roles || [];
    const userPermissions = session?.user?.permissions || [];

    const hasViewPermission =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "view_products") ||
        hasPermission(userRoles, userPermissions, "manage_products") ||
        hasPermission(userRoles, userPermissions, "view_production") ||
        hasPermission(userRoles, userPermissions, "manage_production");

    const canCalculate =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_products") ||
        hasPermission(userRoles, userPermissions, "manage_production");

    const hasManageProducts =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_products");
    const branchCanEditPrice = useBranchPolicy("branch_can_edit_product_price");
    const canApplyPrice = hasManageProducts && branchCanEditPrice;

    const [activeTab, setActiveTab] = useState<WorkspaceTab>("simulation");

    const { data: productRes } = usePricingProductInfo(productUid, hasViewPermission);
    const { data: recRes, isLoading, isError, error, refetch } = useProductPriceRecommendation(
        productUid,
        undefined,
        hasViewPermission,
    );

    const calculateMutation = useCalculateProductPrice(productUid);
    const applyMutation = useApplyProductPrice(productUid);

    const product = productRes?.data;
    const recommendation = recRes?.data?.recommendation;

    const handleRecalculate = async (payload: CalculateProductPricePayload) => {
        const mergedPayload: CalculateProductPricePayload = recommendation
            ? {
                  margin_mode: recommendation.margin_mode,
                  lookback_days: recommendation.lookback_days,
                  rounding_step: recommendation.rounding_step,
                  min_change_threshold: recommendation.min_change_threshold,
                  ...payload,
              }
            : payload;
        try {
            await calculateMutation.mutateAsync(mergedPayload);
            toast.success("Rekomendasi harga produk berhasil dihitung ulang.");
        } catch (err: unknown) {
            toast.error(getErrorMessage(err) || "Gagal menghitung ulang harga produk.");
        }
    };

    const handleApplyFinalPrice = async (payload: ApplyProductPricePayload) => {
        try {
            const res = await applyMutation.mutateAsync(payload);
            toast.success(
                `Harga jual final ${formatRupiah(
                    res.data.applied_selling_price,
                )} berhasil diterapkan.`,
            );
        } catch (err: unknown) {
            toast.error(getErrorMessage(err) || "Gagal menerapkan harga jual final.");
            throw err;
        }
    };

    if (status === "loading") {
        return (
            <div className="space-y-4 pb-28 sm:pb-8">
                <Skeleton className="h-20 w-full rounded-2xl" />
                <Skeleton className="h-24 w-full rounded-2xl" />
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                    <Skeleton className="xl:col-span-7 h-96 rounded-2xl" />
                    <Skeleton className="xl:col-span-5 h-96 rounded-2xl" />
                </div>
            </div>
        );
    }

    if (!hasViewPermission) {
        return (
            <AccessDeniedState
                description="Anda tidak memiliki izin untuk melihat Detail Rekomendasi Harga Produk."
                requiredPermission="view_products"
                showBackButton={true}
            />
        );
    }

    if (isLoading) {
        return (
            <div className="space-y-4 pb-28 sm:pb-8">
                <Skeleton className="h-20 w-full rounded-2xl" />
                <Skeleton className="h-24 w-full rounded-2xl" />
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                    <Skeleton className="xl:col-span-7 h-96 rounded-2xl" />
                    <Skeleton className="xl:col-span-5 h-96 rounded-2xl" />
                </div>
            </div>
        );
    }

    if (isError || !recommendation) {
        return (
            <div className="bg-white border border-rose-200 rounded-2xl p-6 text-center space-y-3 pb-28 sm:pb-8">
                <h2 className="text-base font-bold text-slate-900">
                    Gagal Memuat Rekomendasi Harga Produk
                </h2>
                <p className="text-xs text-slate-500">
                    {getErrorMessage(error) || "Data rekomendasi harga untuk produk ini tidak ditemukan."}
                </p>
                <div className="flex items-center justify-center gap-2 pt-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => router.push(ROUTES.ADMIN_PRICE_RECOMMENDATIONS)}
                        className="h-9 text-xs font-bold rounded-xl"
                    >
                        Kembali ke Radar
                    </Button>
                    <Button
                        type="button"
                        onClick={() => void refetch()}
                        className="h-9 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                        Coba Lagi
                    </Button>
                </div>
            </div>
        );
    }

    const rawDelta =
        recommendation.previous_raw_material_hpp !== null
            ? recommendation.raw_material_hpp - recommendation.previous_raw_material_hpp
            : null;

    return (
        <div className="space-y-3 pb-28 sm:pb-8">
            {/* Top Toolbar */}
            <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => router.push(ROUTES.ADMIN_PRICE_RECOMMENDATIONS)}
                        className="h-9 w-9 p-0 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                        title="Kembali ke Radar Rekomendasi Harga"
                    >
                        <IconArrowLeft size={16} />
                    </Button>
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <h1 className="text-base font-extrabold text-slate-900 truncate">
                                Kalkulasi &amp; Simulasi Harga Produk
                            </h1>
                            <InfoTooltip
                                ariaLabel="Panduan Kalkulasi Harga"
                                side="bottom"
                                content={
                                    <div className="space-y-1">
                                        <p>
                                            <strong>Jaga Margin Bersih</strong> menjaga margin saat ini agar perubahan harga produk lama tetap wajar.
                                        </p>
                                        <p>
                                            <strong>Ikuti Margin Master</strong> memakai target margin Master Produk. Seluruh hitungan bersifat saran sampai Anda klik Terapkan Harga Final.
                                        </p>
                                    </div>
                                }
                            />
                            <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                    recommendation.status === "applied"
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : "bg-slate-100 text-slate-600 border-slate-200"
                                }`}
                            >
                                {recommendation.status === "applied"
                                    ? "Sudah Diterapkan"
                                    : "Simulasi Aktif"}
                            </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                            Dihitung {formatToReadableDate(recommendation.calculated_at)} ·{" "}
                            {recommendation.lookback_days}h
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {/* 2-Tab Switcher */}
                    <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/80">
                        <button
                            type="button"
                            onClick={() => setActiveTab("simulation")}
                            className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                                activeTab === "simulation"
                                    ? "bg-white text-emerald-700 shadow-2xs"
                                    : "text-slate-600 hover:text-slate-900"
                            }`}
                        >
                            <IconTag size={14} />
                            <span>Simulasi</span>
                        </button>
                        <button
                            type="button"
                            data-testid="tab-trend-history"
                            onClick={() => setActiveTab("history")}
                            className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                                activeTab === "history"
                                    ? "bg-white text-emerald-700 shadow-2xs"
                                    : "text-slate-600 hover:text-slate-900"
                            }`}
                        >
                            <IconChartLine size={14} />
                            <span>Tren &amp; Riwayat</span>
                        </button>
                    </div>

                    {canCalculate && (
                        <Button
                            type="button"
                            variant="outline"
                            disabled={calculateMutation.isPending}
                            onClick={() => handleRecalculate({})}
                            className="h-9 px-3 rounded-xl border-emerald-300 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 text-xs font-bold gap-1.5 cursor-pointer"
                        >
                            <IconRefresh
                                size={14}
                                className={calculateMutation.isPending ? "animate-spin" : ""}
                            />
                            <span>Hitung Ulang</span>
                        </Button>
                    )}
                </div>
            </div>

            {/* Product Summary Strip */}
            <div className="bg-white border border-slate-200/80 rounded-2xl p-3 sm:px-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/70 flex items-center justify-center text-emerald-700 shrink-0">
                        <IconPackage size={18} />
                    </div>
                    <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-extrabold text-slate-900 truncate">
                                {product?.nama || "Detail Produk"}
                            </span>
                            {product?.barcode && (
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200">
                                    {product.barcode}
                                </span>
                            )}
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Barang Jadi
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-600">
                            <span className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/70">
                                {recommendation.lookback_days}h ({formatToReadableDate(recommendation.window_start)} – {formatToReadableDate(recommendation.window_end)})
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/70">
                                Produksi {recommendation.product_production_qty} / {recommendation.total_store_production_qty} unit
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/70 font-mono">
                                Bahan {formatRupiah(recommendation.raw_material_hpp)}
                                {rawDelta !== null && rawDelta !== 0
                                    ? ` (${formatSignedRupiah(rawDelta)})`
                                    : ""}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="sm:text-right shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Harga Berlaku
                    </span>
                    <span className="text-lg font-extrabold font-mono text-slate-900 tabular-nums">
                        {formatRupiah(recommendation.current_selling_price)}
                    </span>
                </div>
            </div>

            {activeTab === "simulation" ? (
                <div className="space-y-4">
                    <PricingWarningsBanner
                        warnings={recommendation.warnings_json}
                        canCalculate={canCalculate}
                        isCalculating={calculateMutation.isPending}
                        onRecalculateWith={handleRecalculate}
                    />

                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
                        <div className="xl:col-span-7">
                            <CostLayersBreakdownCard recommendation={recommendation} />
                        </div>

                        <div className="xl:col-span-5">
                            <PricingDecisionCard
                                key={`${recommendation.uid}-${recommendation.calculated_at}-${recommendation.recommended_selling_price}-${recommendation.margin_mode}`}
                                recommendation={recommendation}
                                canCalculate={canCalculate}
                                canApplyPrice={canApplyPrice}
                                branchCanEditPrice={branchCanEditPrice}
                                hasManageProducts={hasManageProducts}
                                isCalculating={calculateMutation.isPending}
                                isApplying={applyMutation.isPending}
                                onRecalculate={handleRecalculate}
                                onApplyFinalPrice={handleApplyFinalPrice}
                            />
                        </div>
                    </div>
                </div>
            ) : (
                <PricingTrendHistoryTab productUid={productUid} isActive={true} />
            )}
        </div>
    );
}
