"use client";

import { DataTable } from "@/components/ui/data-table";
import { DataTableActionButton } from "@/components/ui/data-table-actions";
import { ROUTES } from "@/constants/routes";
import { useAppRouter } from "@/hooks/use-app-router";
import type { PaginatedResponse } from "@/types/api";
import { IconCheck, IconRefresh } from "@tabler/icons-react";
import { useRadarColumns } from "../../hooks/use-radar-columns";
import type { RadarItem } from "../../types";

interface PriceRadarTableProps {
    items: RadarItem[];
    page: number;
    perPage: number;
    onPageChange: (page: number) => void;
    onPerPageChange: (perPage: number) => void;
    meta?: PaginatedResponse<RadarItem>["meta"];
    isLoading?: boolean;
    isFetching?: boolean;
    canCalculate: boolean;
    canApplyPrice: boolean;
    calculatingUid: string | null;
    extraToolbarActions?: React.ReactNode;
    onQuickCalculate: (productUid: string) => void;
    onQuickApplyClick: (item: RadarItem) => void;
}

export function PriceRadarTable({
    items,
    page,
    perPage,
    onPageChange,
    onPerPageChange,
    meta,
    isLoading = false,
    isFetching = false,
    canCalculate,
    canApplyPrice,
    calculatingUid,
    extraToolbarActions,
    onQuickCalculate,
    onQuickApplyClick,
}: PriceRadarTableProps) {
    const router = useAppRouter();
    const columns = useRadarColumns();

    return (
        <DataTable<RadarItem, unknown>
            columns={columns}
            data={items}
            isLoading={isLoading}
            isFetching={isFetching}
            paginationMode="server"
            page={page}
            perPage={perPage}
            onPageChange={onPageChange}
            onPerPageChange={onPerPageChange}
            meta={meta}
            entityName="produk"
            virtualize={false}
            showViewToggle={true}
            emptyMessage="Tidak ada produk yang sesuai filter."
            extraToolbarActions={extraToolbarActions}
            onView={(item) =>
                router.push(ROUTES.ADMIN_PRICE_RECOMMENDATION_DETAIL(item.product_uid))
            }
            extraActions={(item) => {
                const showApply =
                    item.action_suggestion === "increase" &&
                    item.status !== "applied" &&
                    canApplyPrice;
                const showCalculate = !item.is_fresh && canCalculate;

                if (!showApply && !showCalculate) {
                    return null;
                }

                const isCalculating = calculatingUid === item.product_uid;

                return (
                    <>
                        {showApply && (
                            <DataTableActionButton
                                variant="solidEmerald"
                                tooltip="Terapkan Harga Rekomendasi"
                                aria-label="Terapkan"
                                data-action="apply-price"
                                onClick={() => onQuickApplyClick(item)}
                            >
                                <IconCheck size={15} />
                            </DataTableActionButton>
                        )}

                        {showCalculate && (
                            <DataTableActionButton
                                variant="amber"
                                tooltip="Hitung Ulang Harga"
                                aria-label="Hitung"
                                data-action="calculate-price"
                                disabled={isCalculating}
                                onClick={() => onQuickCalculate(item.product_uid)}
                            >
                                <IconRefresh
                                    size={15}
                                    className={isCalculating ? "animate-spin" : ""}
                                />
                            </DataTableActionButton>
                        )}
                    </>
                );
            }}
        />
    );
}
