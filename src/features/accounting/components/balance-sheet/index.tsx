"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { hasPermission, hasRole } from "@/constants/roles";
import { AccessDeniedState } from "@/components/ui/access-denied-state";
import { useBalanceSheet } from "@/features/accounting/api/reports-api";
import { useFlatChartOfAccounts } from "@/features/accounting/api/coa-api";
import { useManualJournalDetail } from "@/features/accounting/api/manual-journal-api";
import { getThisMonthRange } from "@/lib/date-utils";

import { BalanceSheetDashboard } from "./balance-sheet-dashboard";
import { BalanceSheetDetail } from "./balance-sheet-detail";
import { BalanceSheetEditor } from "./balance-sheet-editor";
import { BalanceSheetSkeleton } from "./balance-sheet-skeleton";

export function BalanceSheetReport() {
    const { data: session } = useSession();
    const userRoles = session?.user?.roles || [];
    const userPermissions = session?.user?.permissions || [];
    const hasViewReports =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "view_reports");
    const canManageJournals =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_manual_journals");

    const [asOfDate, setAsOfDate] = useState<string>(() => getThisMonthRange().to);
    const searchParams = useSearchParams();
    
    const action = searchParams.get("action");
    const journalUid = searchParams.get("uid");

    const { data, isLoading, isError, refetch } = useBalanceSheet(asOfDate, {
        enabled: hasViewReports,
    });
    const { data: flatAccounts, isLoading: isLoadingCoas } = useFlatChartOfAccounts(
        { is_postable: true },
        { enabled: hasViewReports }
    );

    const isJournalNeeded = (action === "edit" || action === "detail") && !!journalUid;

    const {
        data: journal,
        isLoading: isJournalLoading,
        isFetching: isJournalFetching,
        isError: isJournalError,
    } = useManualJournalDetail(isJournalNeeded ? journalUid : null, {
        enabled: hasViewReports && isJournalNeeded,
    });

    if (!hasViewReports) {
        return (
            <AccessDeniedState
                description="Anda tidak memiliki izin untuk melihat laporan neraca keuangan."
                requiredPermission="view_reports"
            />
        );
    }

    if ((action === "new" || action === "edit") && !canManageJournals) {
        return (
            <AccessDeniedState
                description="Anda tidak memiliki izin untuk membuat atau mengubah jurnal penyesuaian."
                requiredPermission="manage_manual_journals"
            />
        );
    }

    const isPageLoading =
        isLoading ||
        isLoadingCoas ||
        (isJournalNeeded && (isJournalLoading || isJournalFetching));

    if (isPageLoading) {
        return <BalanceSheetSkeleton />;
    }

    if (isError) {
        return (
            <div className="text-center p-12 text-destructive bg-rose-50/50 border border-rose-100 rounded-2xl">
                <p className="font-bold">Gagal memuat data neraca keuangan.</p>
                <p className="text-xs mt-1 text-rose-600/80">Silakan periksa koneksi internet Anda dan coba lagi.</p>
            </div>
        );
    }

    if (isJournalNeeded && (isJournalError || !journal)) {
        return (
            <div className="text-center p-12 text-destructive bg-rose-50/50 border border-rose-100 rounded-2xl">
                <p className="font-bold">Data jurnal tidak ditemukan.</p>
                <p className="text-xs mt-1 text-rose-600/80">Jurnal mungkin sudah dihapus atau gagal dimuat.</p>
            </div>
        );
    }

    if (action === "edit" && journal && journal.status !== "draft" && flatAccounts) {
        return (
            <BalanceSheetDetail
                journal={journal}
                flatAccounts={flatAccounts}
                canManageJournals={canManageJournals}
            />
        );
    }

    if (action === "new" || action === "edit") {
        return (
            <BalanceSheetEditor
                asOfDate={asOfDate}
                data={data}
                flatAccounts={flatAccounts}
                journal={journal}
                action={action}
                journalUid={journalUid}
                refetch={() => {
                    void refetch();
                }}
            />
        );
    }

    if (action === "detail" && journal && flatAccounts) {
        return (
            <BalanceSheetDetail
                journal={journal}
                flatAccounts={flatAccounts}
                canManageJournals={canManageJournals}
            />
        );
    }

    return (
        <BalanceSheetDashboard
            asOfDate={asOfDate}
            onAsOfDateChange={setAsOfDate}
            data={data}
            flatAccounts={flatAccounts}
        />
    );
}
