import { redirect } from "next/navigation";
import { ROUTES } from "@/constants/routes";

interface LegacyProductionDetailPageProps {
    params: Promise<{ id: string }>;
}

export default async function AdminOldProductionDetailPage({
    params,
}: LegacyProductionDetailPageProps) {
    const { id } = await params;
    redirect(`${ROUTES.ADMIN_PRODUCTION}/${encodeURIComponent(id)}`);
}
