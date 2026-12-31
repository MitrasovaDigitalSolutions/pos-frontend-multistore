"use client";

import { useSession } from "next-auth/react";
import { AccessDeniedState } from "@/components/ui/access-denied-state";
import { hasPermission, hasRole } from "@/constants/roles";
import { useLicenseStatusQuery } from "@/features/license/api/license-api";
import { useAppPreset } from "@/features/license/hooks/use-app-preset";
import { TemplateListTable } from "@/features/pharmacy/components/templates/template-list-table";

export default function AdminPharmacyTemplatesPage() {
    const { data: session, status } = useSession();
    const { isLoading: isLicenseLoading } = useLicenseStatusQuery();
    const { isPharmacy } = useAppPreset();

    if (status === "loading" || isLicenseLoading) {
        return (
            <div className="space-y-4 animate-pulse">
                <div className="h-24 rounded-2xl bg-white border border-slate-100 p-4" />
                <div className="h-64 rounded-2xl bg-white border border-slate-100 p-4" />
            </div>
        );
    }

    if (!isPharmacy) {
        return (
            <AccessDeniedState
                title="Modul Farmasi Tidak Aktif"
                description="Fitur Template Racikan hanya tersedia untuk preset bisnis Apotek / Farmasi."
            />
        );
    }

    const roles = session?.user?.roles || [];
    const permissions = session?.user?.permissions || [];
    const canView =
        hasRole(roles, "admin") ||
        hasPermission(roles, permissions, "view_sales") ||
        hasPermission(roles, permissions, "create_sales");

    if (!canView) {
        return (
            <AccessDeniedState
                description="Anda tidak memiliki izin untuk melihat daftar template racikan."
                requiredPermission="view_sales"
            />
        );
    }

    return (
        <div className="space-y-4 pb-28 sm:pb-8">
            <TemplateListTable />
        </div>
    );
}

