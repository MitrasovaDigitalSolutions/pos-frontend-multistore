"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ProductionCreatePage } from "@/features/production/components/create/production-create-page";
import { Skeleton } from "@/components/ui/skeleton";

function ProductionCreateSkeleton() {
    return (
        <div className="space-y-4 animate-pulse">
            <Skeleton className="h-16 w-full rounded-2xl" />
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
                <Skeleton className="xl:col-span-6 h-80 rounded-2xl" />
                <Skeleton className="xl:col-span-6 h-80 rounded-2xl" />
            </div>
        </div>
    );
}

function ProductionCreateClient() {
    const searchParams = useSearchParams();
    const copyFromUid = searchParams?.get("copyFrom") || null;
    return <ProductionCreatePage copyFromUid={copyFromUid} />;
}

export default function AdminManufacturingProductionCreatePage() {
    return (
        <Suspense fallback={<ProductionCreateSkeleton />}>
            <ProductionCreateClient />
        </Suspense>
    );
}
