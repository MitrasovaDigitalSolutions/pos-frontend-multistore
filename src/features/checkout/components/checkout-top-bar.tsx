"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { OfflineReadinessBadge } from "@/features/checkout/components/offline-readiness-badge";
import type { OfflineReadinessState } from "@/hooks/use-offline-readiness";
import { cn, getImageUrl } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settings-store";
import { IconCash, IconHome, IconLogout, IconScan, IconWifi, IconBuildingStore, IconHelp } from "@tabler/icons-react";
import { useSession } from "next-auth/react";
import { useActiveStoreStore } from "@/stores/active-store-store";
import { Show } from "@/components/ui/show";

import type { SyncProgress } from "@/features/checkout/services/catalog-sync-manager";

const emptySubscribe = () => () => {};

interface CheckoutTopBarProps {
    transactionId: string | null;
    activeDrawerSession: { uid: string } | null | undefined;
    hasAccessAdmin: boolean;
    onInfoSesiClick: () => void;
    onLogout: () => void;
    onDashboardClick: () => void;
    onTutorialClick?: () => void;
    isOnline?: boolean;
    pendingCount?: number;
    isSyncing?: boolean;
    onSyncClick?: () => void;
    offlineReadiness?: OfflineReadinessState;
    onCatalogSyncRequest?: () => void;
    isCatalogSyncing?: boolean;
    catalogProgress?: SyncProgress;
}

export function CheckoutTopBar({
    transactionId,
    activeDrawerSession,
    hasAccessAdmin,
    onInfoSesiClick,
    onLogout,
    onDashboardClick,
    onTutorialClick,
    isOnline = true,
    pendingCount = 0,
    isSyncing = false,
    onSyncClick,
    offlineReadiness,
    onCatalogSyncRequest,
    isCatalogSyncing = false,
    catalogProgress,
}: CheckoutTopBarProps) {
    const isHydrated = useSyncExternalStore(
        emptySubscribe,
        () => true,
        () => false
    );

    // Subscribe to settings object so component re-renders when settings hydrate/update
    const settings = useSettingsStore((state) => state.settings);
    const appName = isHydrated && settings["app_name"] ? settings["app_name"] : "MSDS POS";
    const appLogoRaw = isHydrated && settings["app_logo_url"] ? settings["app_logo_url"] : "";
    const appLogo = getImageUrl(appLogoRaw);

    const { data: session } = useSession();
    const activeStoreUid = useActiveStoreStore((state) => state.activeStoreUid);
    const activeStore = isHydrated
        ? session?.user?.stores?.find((s) => s.uid === activeStoreUid)
        : undefined;

    return (
        <div className="bg-slate-900 text-white h-10 px-3 sm:px-5 flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <Show.When isTrue={Boolean(appLogo)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={appLogo} alt={appName} className="h-6 w-auto shrink-0 rounded" />
                </Show.When>
                <Show.When isTrue={!appLogo}>
                    <IconScan size={20} className="text-emerald-400 shrink-0" />
                </Show.When>
                <span className="font-bold text-[12px] tracking-wide truncate max-w-28 sm:max-w-none shrink-0">
                    <span className="hidden sm:inline">{appName} — Cashier Terminal</span>
                    <span className="inline sm:hidden">{appName.toUpperCase().endsWith("POS") ? appName : `${appName.substring(0, 8)} POS`}</span>
                </span>
                <Show.When isTrue={Boolean(activeStore)}>
                    <span className="inline-flex items-center gap-1 bg-slate-800 text-emerald-400 border border-slate-700 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full shrink-0">
                        <IconBuildingStore size={12} className="text-emerald-500" />
                        <span>{activeStore?.nama}</span>
                    </span>
                </Show.When>
                <Show.When isTrue={Boolean(transactionId)}>
                    <span className="bg-emerald-700 text-emerald-100 text-[9px] font-bold px-2 py-0.5 rounded-full tracking-wider shrink-0">
                        TRX #{transactionId}
                    </span>
                </Show.When>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                <Button
                    id="topbar-cash-drawer-btn"
                    variant="ghost"
                    onClick={onInfoSesiClick}
                    className={cn(
                        "text-[11px] font-bold h-7 px-2 sm:px-2.5 rounded-md flex items-center gap-1.5 cursor-pointer bg-transparent border-none transition-colors",
                        activeDrawerSession
                            ? "text-emerald-400 hover:text-emerald-300 hover:bg-emerald-950/20"
                            : "text-amber-400 hover:text-amber-300 hover:bg-amber-950/20"
                    )}
                >
                    <IconCash size={15} />
                    {activeDrawerSession && (
                        <span
                            className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"
                            aria-hidden="true"
                        />
                    )}
                    <span className="hidden sm:inline">
                        {activeDrawerSession ? "Info Laci Kasir" : "Buka Shift Kasir"}
                    </span>
                </Button>
                <div className="w-px h-4 bg-slate-800" />

                {/* Panduan Tutorial */}
                <Button
                    id="btn-tutorial-help"
                    variant="ghost"
                    onClick={onTutorialClick}
                    className="text-[11px] font-bold text-teal-400 hover:text-teal-300 hover:bg-teal-950/20 h-7 px-2 sm:px-2.5 rounded-md flex items-center gap-1.5 cursor-pointer bg-transparent border-none transition-colors"
                    title="Pusat Panduan & Tutorial Kasir"
                >
                    <IconHelp size={15} />
                    <span className="hidden sm:inline">Panduan</span>
                </Button>
                <div className="w-px h-4 bg-slate-800" />

                <Show.When isTrue={hasAccessAdmin}>
                    <>
                        <Button
                            variant="ghost"
                            onClick={onDashboardClick}
                            className="text-[11px] font-bold text-slate-300 hover:text-white hover:bg-slate-800 h-7 px-2 sm:px-2.5 rounded-md flex items-center gap-1.5 cursor-pointer bg-transparent border-none transition-colors"
                        >
                            <IconHome size={15} />
                            <span className="hidden sm:inline">Admin</span>
                        </Button>
                        <div className="w-px h-4 bg-slate-800" />
                    </>
                </Show.When>

                <Button
                    variant="ghost"
                    onClick={onLogout}
                    className="text-[11px] font-bold text-rose-400 hover:text-rose-300 hover:bg-rose-950/20 h-7 px-2 sm:px-2.5 rounded-md flex items-center gap-1.5 cursor-pointer bg-transparent border-none transition-colors"
                >
                    <IconLogout size={15} />
                    <span className="hidden sm:inline">Logout</span>
                </Button>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-3 text-xs font-semibold text-slate-400">
                {/* Offline Readiness Badge */}
                <div id="topbar-offline-readiness" className="hidden sm:block">
                    <Show.When isTrue={Boolean(offlineReadiness)}>
                        <OfflineReadinessBadge
                            state={offlineReadiness!}
                            onRefreshRequest={onCatalogSyncRequest}
                            isSyncing={isCatalogSyncing}
                            catalogProgress={catalogProgress}
                        />
                    </Show.When>
                </div>

                <div className="hidden sm:block w-px h-4 bg-slate-800" />

                {/* Network / Sync Status */}
                <div id="topbar-network-status">
                    {!isOnline ? (
                        <button
                            onClick={onSyncClick}
                            className="flex items-center gap-1.5 text-rose-500 hover:text-rose-400 px-2 py-1 rounded-lg transition-all cursor-pointer font-bold outline-none border-none bg-transparent"
                            title="Status Offline"
                        >
                            <IconWifi size={16} className="opacity-60" />
                            <span className="hidden sm:inline">Offline {pendingCount > 0 ? `(${pendingCount} pending)` : "(Ready)"}</span>
                        </button>
                    ) : pendingCount > 0 ? (
                        <button
                            onClick={onSyncClick}
                            disabled={isSyncing}
                            className="flex items-center gap-1.5 text-amber-500 border border-amber-500/20 bg-amber-500/5 hover:bg-amber-500/10 px-2.5 py-1 rounded-lg transition-all cursor-pointer font-bold disabled:opacity-60 outline-none"
                            title="Sinkronisasi Transaksi"
                        >
                            <IconWifi size={16} className={isSyncing ? "animate-spin" : ""} />
                            <span className="hidden sm:inline">Sinkronisasi {pendingCount} Transaksi</span>
                        </button>
                    ) : (
                        <button
                            onClick={onSyncClick}
                            className="flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 px-2 py-1 rounded-lg transition-all cursor-pointer font-bold outline-none border-none bg-transparent"
                            title="Status Online"
                        >
                            <IconWifi size={16} />
                            <span className="hidden sm:inline">Online</span>
                        </button>
                    )}
                </div>
                <div className="hidden xl:block w-px h-4 bg-slate-800" />
                <div className="hidden xl:block">Terminal: POS-01</div>
            </div>
        </div>
    );
}
