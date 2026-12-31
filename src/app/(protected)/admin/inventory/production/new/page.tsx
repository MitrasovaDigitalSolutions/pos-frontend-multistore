import { redirect } from "next/navigation";
import { ROUTES } from "@/constants/routes";

interface LegacyProductionCreatePageProps {
    searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminOldProductionCreatePage({
    searchParams,
}: LegacyProductionCreatePageProps) {
    const resolved = searchParams ? await searchParams : {};
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(resolved)) {
        if (Array.isArray(value)) {
            for (const item of value) {
                if (item !== undefined) query.append(key, item);
            }
        } else if (value !== undefined) {
            query.set(key, value);
        }
    }
    const qs = query.toString();
    redirect(qs ? `${ROUTES.ADMIN_PRODUCTION_CREATE}?${qs}` : ROUTES.ADMIN_PRODUCTION_CREATE);
}
