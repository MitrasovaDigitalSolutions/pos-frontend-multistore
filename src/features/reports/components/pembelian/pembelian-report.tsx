"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { useSession } from "next-auth/react";
import { hasRole, hasPermission } from "@/constants/roles";
import { usePembelianReport } from "../../api/reports-api";
import { PembelianHeaderFilters } from "./pembelian-header-filters";
import { PembelianSummaryCard } from "./pembelian-summary-card";
import { PembelianDetailsTable } from "./pembelian-details-table";
import { toast } from "sonner";
import { formatToISO, isInvalidDateRange, todayStr } from "@/lib/date-utils";
import { AccessDeniedState } from "@/components/ui/access-denied-state";
import { ReportsTutorialController } from "../../tutorial/components/reports-tutorial-controller";
import { MOCK_PEMBELIAN } from "../../tutorial/constants/reports-tutorial-constants";
import { useReportsTutorialStore } from "@/stores/reports-tutorial-store";

interface PembelianFilterValues {
    fromDate: string;
    toDate: string;
    includeItems: boolean;
    includePayments: boolean;
}

export function PembelianReportView() {
    const { data: session, status } = useSession();
    const userRoles = session?.user?.roles || [];
    const userPermissions = session?.user?.permissions || [];
    const isTutorialRunning = useReportsTutorialStore((state) => state.isRunning);

    const hasViewReports =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "view_reports");

    // Default: 30 days ago to today
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [appliedFilters, setAppliedFilters] = useState<PembelianFilterValues>({
        fromDate: formatToISO(thirtyDaysAgo),
        toDate: todayStr(),
        includeItems: true,
        includePayments: true,
    });

    const methods = useForm<PembelianFilterValues>({
        defaultValues: appliedFilters,
    });

    const { data: reportData, isLoading, isFetching, refetch } = usePembelianReport(
        appliedFilters.fromDate,
        appliedFilters.toDate,
        appliedFilters.includeItems,
        appliedFilters.includePayments,
        { enabled: hasViewReports }
    );

    // Saat tutorial berjalan, pakai data contoh agar walkthrough selalu utuh.
    const activeData = isTutorialRunning ? MOCK_PEMBELIAN : reportData;

    if (status === "loading") {
        return (
            <div className="space-y-4 animate-pulse">
                <div className="h-28 rounded-2xl bg-white border border-slate-100 p-4" />
                <div className="h-64 rounded-2xl bg-white border border-slate-100 p-4" />
            </div>
        );
    }

    if (!hasViewReports) {
        return (
            <AccessDeniedState
                description="Anda tidak memiliki izin untuk melihat laporan pembelian."
                requiredPermission="view_reports"
            />
        );
    }

    const handleFilterSubmit = (data: PembelianFilterValues) => {
        if (isInvalidDateRange(data.fromDate, data.toDate)) {
            toast.error("Tanggal awal tidak boleh lebih besar dari tanggal akhir.");
            return;
        }
        setAppliedFilters(data);
    };

    const handleFilterReset = () => {
        const defaults = {
            fromDate: formatToISO(thirtyDaysAgo),
            toDate: todayStr(),
            includeItems: true,
            includePayments: true,
        };
        methods.reset(defaults);
        setAppliedFilters(defaults);
    };

    return (
        <div className="space-y-6 pb-28 sm:pb-8">
            {/* Header & Filters Section */}
            <PembelianHeaderFilters
                methods={methods}
                onSubmit={handleFilterSubmit}
                onReset={handleFilterReset}
                onRefetch={refetch}
                isLoading={isLoading}
                isFetching={isFetching}
                hasReportData={!!activeData}
                appliedFilters={appliedFilters}
            />

            {/* Metrics Summary Card Section */}
            <PembelianSummaryCard
                reportData={activeData}
                isLoading={isLoading && !isTutorialRunning}
            />

            {/* Expandable Rows Table Section */}
            <PembelianDetailsTable
                reportData={activeData}
                isLoading={isLoading && !isTutorialRunning}
                appliedFilters={appliedFilters}
            />

            <ReportsTutorialController />
        </div>
    );
}
