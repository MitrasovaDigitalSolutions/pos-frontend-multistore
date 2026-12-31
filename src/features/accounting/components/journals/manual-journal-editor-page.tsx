"use client";

import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { hasRole, hasPermission } from "@/constants/roles";
import { useFlatChartOfAccounts } from "@/features/accounting/api/coa-api";
import { useManualJournalDetail } from "@/features/accounting/api/manual-journal-api";
import { BalanceSheetEditor } from "@/features/accounting/components/balance-sheet/balance-sheet-editor";
import { BalanceSheetDetail } from "@/features/accounting/components/balance-sheet/balance-sheet-detail";
import { BalanceSheetSkeleton } from "@/features/accounting/components/balance-sheet/balance-sheet-skeleton";
import { AccessDeniedState } from "@/components/ui/access-denied-state";
import { todayStr } from "@/lib/date-utils";
import { JournalTutorialController } from "@/features/accounting/journal-tutorial/components/journal-tutorial-controller";

export function ManualJournalEditorPage() {
    const { data: session } = useSession();
    const searchParams = useSearchParams();

    const userRoles = session?.user?.roles || [];
    const userPermissions = session?.user?.permissions || [];

    const canManageJournals =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_manual_journals");
    const hasAccess =
        canManageJournals ||
        hasPermission(userRoles, userPermissions, "view_manual_journals") ||
        hasPermission(userRoles, userPermissions, "view_reports");

    const actionParam = searchParams.get("action");
    const journalUid = searchParams.get("uid");

    // Default to "new" mode when accessing the direct manual journal menu without query params
    const action = actionParam || (journalUid ? "edit" : "new");

    const { data: flatAccounts, isLoading: isLoadingCoas } = useFlatChartOfAccounts(
        { is_postable: true },
        { enabled: hasAccess }
    );

    const isJournalNeeded = (action === "edit" || action === "detail") && !!journalUid;

    const {
        data: journal,
        isLoading: isJournalLoading,
        isFetching: isJournalFetching,
        isError: isJournalError,
        refetch: refetchJournal,
    } = useManualJournalDetail(isJournalNeeded ? journalUid : null, {
        enabled: hasAccess && isJournalNeeded,
    });

    const isPageLoading =
        isLoadingCoas ||
        (isJournalNeeded && (isJournalLoading || isJournalFetching));

    if (!hasAccess) {
        return (
            <AccessDeniedState
                description="Anda tidak memiliki izin untuk melihat atau mengelola entri jurnal manual."
                requiredPermission="view_manual_journals"
            />
        );
    }

    if ((action === "new" || action === "edit") && !canManageJournals) {
        return (
            <AccessDeniedState
                description="Anda tidak memiliki izin untuk membuat atau mengubah entri jurnal manual."
                requiredPermission="manage_manual_journals"
            />
        );
    }

    if (isPageLoading) {
        return <BalanceSheetSkeleton />;
    }

    if (isJournalNeeded && (isJournalError || !journal)) {
        return (
            <div className="text-center p-12 text-destructive bg-rose-50/50 border border-rose-100 rounded-2xl">
                <p className="font-bold">Data jurnal manual tidak ditemukan.</p>
                <p className="text-xs mt-1 text-rose-600/80">Jurnal mungkin sudah dihapus atau gagal dimuat.</p>
            </div>
        );
    }

    if ((action === "detail" || (action === "edit" && journal?.status !== "draft")) && journal && flatAccounts) {
        return (
            <BalanceSheetDetail
                journal={journal}
                flatAccounts={flatAccounts}
                canManageJournals={canManageJournals}
            />
        );
    }

    return (
        <>
            <JournalTutorialController />
            <BalanceSheetEditor
                asOfDate={todayStr()}
                flatAccounts={flatAccounts || []}
                journal={journal}
                action={action}
                journalUid={journalUid}
                refetch={() => {
                    void refetchJournal();
                }}
            />
        </>
    );
}
