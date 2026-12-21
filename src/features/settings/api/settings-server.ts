import type { AppSetting } from "./settings-api";
import { getServerApiUrl } from "@/lib/server-api-url";

export async function getSettingsOnServer(): Promise<AppSetting[]> {
    const apiUrl = getServerApiUrl();
    if (!apiUrl) {
        return [];
    }

    try {
        const res = await fetch(`${apiUrl}/api/v1/settings`, {
            cache: "no-store",
            signal: AbortSignal.timeout(5000),
        });
        if (!res.ok) {
            console.error("Failed to fetch settings from server, status:", res.status);
            return [];
        }
        const response = (await res.json()) as { data: AppSetting[] };
        return response.data || [];
    } catch (e) {
        console.error("Error fetching settings on server:", e);
        return [];
    }
}

export async function getSettingOnServer(key: string, defaultValue = ""): Promise<string> {
    const settings = await getSettingsOnServer();
    const setting = settings.find((s) => s.key === key);
    return setting && setting.value !== null && setting.value !== undefined
        ? setting.value
        : defaultValue;
}
