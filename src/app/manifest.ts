import type { MetadataRoute } from "next/dist/lib/metadata/types/metadata-interface";
import { getSettingsOnServer } from "@/features/settings/api/settings-server";
import { getImageUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
    const settings = await getSettingsOnServer();
    const findSetting = (key: string, defaultValue: string) => {
        const found = settings.find((s) => s.key === key);
        return found && found.value !== null && found.value !== undefined
            ? found.value
            : defaultValue;
    };

    const appName = findSetting("app_name", "MSDS POS");
    const appDescription = findSetting(
        "app_description",
        `Sistem Point of Sale Modern untuk ${appName}`,
    );

    const shortName = appName.length > 12 ? appName.substring(0, 10) + " POS" : appName;
    const appLogoRaw = findSetting("app_logo_url", "/logo/logo.png");
    const appLogo = getImageUrl(appLogoRaw);

    return {
        name: appName.toUpperCase().endsWith("POS") ? appName : `${appName} POS`,
        short_name: shortName,
        description: appDescription,
        theme_color: "#0f172a",
        background_color: "#ffffff",
        display: "standalone",
        orientation: "any",
        scope: "/",
        start_url: "/checkout",
        icons: [
            {
                src: appLogo || "/logo/logo.png",
                sizes: "512x512",
                type: "image/png",
                purpose: "any",
            },
        ],
    };
}
