"use client";

import { useMemo, useState } from "react";
import {
    DndContext,
    DragOverlay,
    PointerSensor,
    closestCenter,
    useSensor,
    useSensors,
    type DragEndEvent,
    type DragStartEvent,
} from "@dnd-kit/core";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { AccessDeniedState } from "@/components/ui/access-denied-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { hasPermission, hasRole } from "@/constants/roles";
import { ROUTES } from "@/constants/routes";
import { useAppRouter } from "@/hooks/use-app-router";
import { getErrorMessage } from "@/shared/errors/api-error";
import { IconArrowRight, IconRefresh } from "@tabler/icons-react";
import {
    useCalculateBulkPriceRecommendations,
    useCostMappingBoard,
    useSyncCostMappings,
} from "../../api/pricing-api";
import { COST_LAYER_META } from "../../constants/pricing-constants";
import type { CostCategoryChip, CostComponentKey } from "../../types";
import { CostLayerCard } from "./cost-layer-card";
import { CostMappingHeader } from "./cost-mapping-header";
import { CostMappingStats } from "./cost-mapping-stats";
import { DraggableExpenseChip } from "./draggable-expense-chip";
import { UnassignedExpenseDrawer } from "./unassigned-expense-drawer";

export function CostMappingBoard() {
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

    const canEdit =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_production") ||
        hasPermission(userRoles, userPermissions, "manage_expenses") ||
        hasPermission(userRoles, userPermissions, "manage_products");

    const canCalculate =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_products") ||
        hasPermission(userRoles, userPermissions, "manage_production");

    const [lookbackDays, setLookbackDays] = useState<number>(30);
    const [unassignedSearch, setUnassignedSearch] = useState("");
    const [selectedUids, setSelectedUids] = useState<string[]>([]);
    const [activeChip, setActiveChip] = useState<CostCategoryChip | null>(null);
    const [hasChangedMapping, setHasChangedMapping] = useState(false);

    const { data: res, isLoading } = useCostMappingBoard(
        { lookback_days: lookbackDays },
        hasViewPermission,
    );
    const syncMutation = useSyncCostMappings();
    const bulkMutation = useCalculateBulkPriceRecommendations();

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: { distance: 8 },
        }),
    );

    const board = res?.data;

    // Derive board sections directly from React Query cache (updated optimistically by useSyncCostMappings)
    const { layersMap, layerTotals, unassignedCategories, effectiveSummary } = useMemo(() => {
        const emptyLayers: Record<CostComponentKey, CostCategoryChip[]> = {
            direct_batch_cost: [],
            monthly_overhead: [],
            raw_material_hpp: [],
        };
        const totals: Record<CostComponentKey, number> = {
            direct_batch_cost: 0,
            monthly_overhead: 0,
            raw_material_hpp: 0,
        };

        if (!board) {
            return {
                layersMap: emptyLayers,
                layerTotals: totals,
                unassignedCategories: [] as CostCategoryChip[],
                effectiveSummary: {
                    total_layers: 3,
                    total_categories: 0,
                    assigned_count: 0,
                    unassigned_count: 0,
                    progress_percent: 0,
                    assigned_window_total: 0,
                    unassigned_window_total: 0,
                },
            };
        }

        for (const comp of board.components) {
            if (emptyLayers[comp.key]) {
                emptyLayers[comp.key] = comp.categories;
                totals[comp.key] = Number(comp.amount_window || 0);
            }
        }

        return {
            layersMap: emptyLayers,
            layerTotals: totals,
            unassignedCategories: board.unassigned_categories,
            effectiveSummary: board.summary,
        };
    }, [board]);

    const filteredUnassigned = useMemo(() => {
        if (!unassignedSearch.trim()) return unassignedCategories;
        const q = unassignedSearch.toLowerCase();
        return unassignedCategories.filter(
            (c) =>
                c.nama.toLowerCase().includes(q) ||
                (c.coa?.kode && c.coa.kode.toLowerCase().includes(q)),
        );
    }, [unassignedCategories, unassignedSearch]);

    const persistMoves = async (
        moves: Array<{ expense_category_uid: string; cost_component: CostComponentKey | null }>,
        successMessage: string,
    ) => {
        if (!canEdit || moves.length === 0) return;

        setSelectedUids((prev) =>
            prev.filter((uid) => !moves.some((m) => m.expense_category_uid === uid)),
        );

        try {
            await syncMutation.mutateAsync({
                mappings: moves,
                lookback_days: lookbackDays,
            });
            setHasChangedMapping(true);
            toast.success(successMessage);
        } catch (err: unknown) {
            toast.error(getErrorMessage(err) || "Gagal menyimpan pemetaan biaya.");
        }
    };

    const handleMoveSingle = (
        categoryUid: string,
        targetLayer: CostComponentKey | null,
    ) => {
        const label = targetLayer
            ? COST_LAYER_META[targetLayer].title
            : "Dikecualikan dari Harga";
        void persistMoves(
            [{ expense_category_uid: categoryUid, cost_component: targetLayer }],
            `Kategori dipindahkan ke "${label}".`,
        );
    };

    const handleBulkAssign = (targetLayer: CostComponentKey) => {
        if (selectedUids.length === 0) return;
        const label = COST_LAYER_META[targetLayer].title;
        void persistMoves(
            selectedUids.map((uid) => ({
                expense_category_uid: uid,
                cost_component: targetLayer,
            })),
            `${selectedUids.length} kategori dipindahkan ke "${label}".`,
        );
    };

    const handleDragStart = (event: DragStartEvent) => {
        if (!canEdit) return;
        const chip = event.active.data.current?.chip as CostCategoryChip | undefined;
        if (chip) setActiveChip(chip);
    };

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        setActiveChip(null);
        if (!over || !canEdit) return;

        const chip = active.data.current?.chip as CostCategoryChip | undefined;
        if (!chip) return;

        const overId = String(over.id);
        let targetLayer: CostComponentKey | null = null;
        if (
            overId === "direct_batch_cost" ||
            overId === "monthly_overhead" ||
            overId === "raw_material_hpp"
        ) {
            targetLayer = overId;
        } else if (overId === "unassigned") {
            targetLayer = null;
        } else {
            return;
        }

        if (chip.cost_component === targetLayer) return;
        handleMoveSingle(chip.expense_category_uid, targetLayer);
    };

    const handleToggleSelect = (uid: string) => {
        setSelectedUids((prev) =>
            prev.includes(uid) ? prev.filter((item) => item !== uid) : [...prev, uid],
        );
    };

    const handleToggleSelectAll = () => {
        if (selectedUids.length === filteredUnassigned.length && filteredUnassigned.length > 0) {
            setSelectedUids([]);
        } else {
            setSelectedUids(filteredUnassigned.map((c) => c.expense_category_uid));
        }
    };

    const handleRecalculateAllAfterMapping = async () => {
        try {
            const result = await bulkMutation.mutateAsync({ lookback_days: lookbackDays });
            setHasChangedMapping(false);
            toast.success(
                `Berhasil menghitung ulang ${result.data.recalculated_count} produk di Radar Harga.`,
            );
            router.push(ROUTES.ADMIN_PRICE_RECOMMENDATIONS);
        } catch (err: unknown) {
            toast.error(getErrorMessage(err) || "Gagal menghitung ulang Radar Harga.");
        }
    };

    if (status === "loading") {
        return (
            <div className="space-y-4 pb-28 sm:pb-8">
                <Skeleton className="h-24 w-full rounded-2xl" />
                <Skeleton className="h-28 w-full rounded-2xl" />
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <Skeleton className="lg:col-span-4 h-96 rounded-2xl" />
                    <Skeleton className="lg:col-span-8 h-96 rounded-2xl" />
                </div>
            </div>
        );
    }

    if (!hasViewPermission) {
        return (
            <AccessDeniedState
                description="Anda tidak memiliki izin untuk membuka Pemetaan Biaya Harga."
                requiredPermission="view_products"
                showBackButton={true}
            />
        );
    }

    if (isLoading) {
        return (
            <div className="space-y-4 pb-28 sm:pb-8">
                <Skeleton className="h-24 w-full rounded-2xl" />
                <Skeleton className="h-28 w-full rounded-2xl" />
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <Skeleton className="lg:col-span-4 h-96 rounded-2xl" />
                    <Skeleton className="lg:col-span-8 h-96 rounded-2xl" />
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-4 pb-28 sm:pb-8">
            <CostMappingHeader
                lookbackDays={lookbackDays}
                onLookbackDaysChange={setLookbackDays}
                windowStart={board?.window_start}
                windowEnd={board?.window_end}
                canEdit={canEdit}
            />

            {hasChangedMapping && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs font-semibold text-emerald-900">
                        Pemetaan biaya baru saja diperbarui. Hitung ulang Radar agar seluruh rekomendasi harga mengikuti aturan terbaru.
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                        {canCalculate && (
                            <Button
                                type="button"
                                disabled={bulkMutation.isPending}
                                onClick={handleRecalculateAllAfterMapping}
                                className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold gap-1.5 cursor-pointer"
                            >
                                <IconRefresh size={14} className={bulkMutation.isPending ? "animate-spin" : ""} />
                                <span>Hitung Ulang Semua Produk</span>
                            </Button>
                        )}
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => router.push(ROUTES.ADMIN_PRICE_RECOMMENDATIONS)}
                            className="h-9 px-3 rounded-xl border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100 text-xs font-bold gap-1 cursor-pointer"
                        >
                            <span>Lihat Radar</span>
                            <IconArrowRight size={14} />
                        </Button>
                    </div>
                </div>
            )}

            <CostMappingStats summary={effectiveSummary} lookbackDays={lookbackDays} />

            <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
            >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                    <div className="lg:col-span-4">
                        <UnassignedExpenseDrawer
                            categories={filteredUnassigned}
                            searchQuery={unassignedSearch}
                            onSearchChange={setUnassignedSearch}
                            selectedUids={selectedUids}
                            onToggleSelect={handleToggleSelect}
                            onToggleSelectAll={handleToggleSelectAll}
                            onBulkAssign={handleBulkAssign}
                            onMoveToLayer={handleMoveSingle}
                            canEdit={canEdit}
                            isSyncing={syncMutation.isPending}
                        />
                    </div>

                    <div className="lg:col-span-8 space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <CostLayerCard
                                layerKey="direct_batch_cost"
                                categories={layersMap.direct_batch_cost}
                                unassignedCategories={unassignedCategories}
                                amountWindow={layerTotals.direct_batch_cost}
                                canEdit={canEdit}
                                isSyncing={syncMutation.isPending}
                                onMoveToLayer={handleMoveSingle}
                            />
                            <CostLayerCard
                                layerKey="monthly_overhead"
                                categories={layersMap.monthly_overhead}
                                unassignedCategories={unassignedCategories}
                                amountWindow={layerTotals.monthly_overhead}
                                canEdit={canEdit}
                                isSyncing={syncMutation.isPending}
                                onMoveToLayer={handleMoveSingle}
                            />
                        </div>

                        <CostLayerCard
                            layerKey="raw_material_hpp"
                            categories={layersMap.raw_material_hpp}
                            unassignedCategories={unassignedCategories}
                            amountWindow={layerTotals.raw_material_hpp}
                            canEdit={canEdit}
                            isSyncing={syncMutation.isPending}
                            onMoveToLayer={handleMoveSingle}
                        />
                    </div>
                </div>

                <DragOverlay>
                    {activeChip ? (
                        <DraggableExpenseChip
                            chip={activeChip}
                            canEdit={canEdit}
                            isOverlay={true}
                        />
                    ) : null}
                </DragOverlay>
            </DndContext>
        </div>
    );
}
