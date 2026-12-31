"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { useSession } from "next-auth/react";
import { hasRole, hasPermission } from "@/constants/roles";
import { useLabaRugiReport } from "../../api/reports-api";
import { LabaRugiHeaderFilters } from "./laba-rugi-header-filters";
import { LabaRugiSummaryCard } from "./laba-rugi-summary-card";
import { LabaRugiDetailsTable } from "./laba-rugi-details-table";
import { toast } from "sonner";
import { formatToISO, isInvalidDateRange, todayStr } from "@/lib/date-utils";
import { AccessDeniedState } from "@/components/ui/access-denied-state";
import { ReportsTutorialController } from "../../tutorial/components/reports-tutorial-controller";
import { MOCK_LABA_RUGI } from "../../tutorial/constants/reports-tutorial-constants";
import { useReportsTutorialStore } from "@/stores/reports-tutorial-store";

interface LabaRugiFilterValues {
    fromDate: string;
    toDate: string;
    interval: string;
}

export function LabaRugiReportView() {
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

    const [appliedFilters, setAppliedFilters] = useState<LabaRugiFilterValues>({
        fromDate: formatToISO(thirtyDaysAgo),
        toDate: todayStr(),
        interval: "daily",
    });

    const methods = useForm<LabaRugiFilterValues>({
        defaultValues: appliedFilters,
    });

    const { data: reportData, isLoading, isFetching, refetch } = useLabaRugiReport(
        appliedFilters.fromDate,
        appliedFilters.toDate,
        appliedFilters.interval,
        { enabled: hasViewReports }
    );

    // Saat tutorial berjalan, pakai data contoh agar walkthrough selalu utuh
    // (tidak bergantung pada periode yang mungkin kosong) — aman & in-memory.
    const activeData = isTutorialRunning ? MOCK_LABA_RUGI : reportData;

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
                description="Anda tidak memiliki izin untuk melihat laporan laba rugi."
                requiredPermission="view_reports"
            />
        );
    }

    const handleFilterSubmit = (data: LabaRugiFilterValues) => {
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
            interval: "daily",
        };
        methods.reset(defaults);
        setAppliedFilters(defaults);
    };

    return (
        <div className="space-y-6 pb-28 sm:pb-8">
            {/* Header & Filters Section */}
            <LabaRugiHeaderFilters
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
            <LabaRugiSummaryCard
                reportData={activeData}
                isLoading={isLoading && !isTutorialRunning}
            />

            {/* Transactions Details Table Section */}
            <LabaRugiDetailsTable
                reportData={activeData}
                isLoading={isLoading && !isTutorialRunning}
            />

            <ReportsTutorialController />
        </div>
    );
}
