"use client";

import { useEffect } from "react";
import { useSettingsStore } from "@/stores/settings-store";
import { useSession } from "next-auth/react";
import { useActiveStoreStore } from "@/stores/active-store-store";

export function SettingsProvider({ children }: { children: React.ReactNode }) {
    const hydrateFromCache = useSettingsStore((state) => state.hydrateFromCache);
    const fetchSettings = useSettingsStore((state) => state.fetchSettings);
    const activeStoreUid = useActiveStoreStore((state) => state.activeStoreUid);
    const setActiveStore = useActiveStoreStore((state) => state.setActiveStore);
    const { data: session, status } = useSession();

    useEffect(() => {
        hydrateFromCache();
        if (status === "authenticated") {
            if (!activeStoreUid) {
                const fallbackStoreUid =
                    session?.user?.store_uid ?? session?.user?.stores?.[0]?.uid ?? null;
                if (fallbackStoreUid) {
                    setActiveStore(fallbackStoreUid);
                    return;
                }
            }
            if (activeStoreUid) {
                fetchSettings();
            }
        } else if (status === "unauthenticated") {
            setActiveStore(null);
        }
    }, [status, activeStoreUid, session, setActiveStore, hydrateFromCache, fetchSettings]);

    return <>{children}</>;
}
