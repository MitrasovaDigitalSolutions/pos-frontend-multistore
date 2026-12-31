"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { OfflineReadinessState } from "@/hooks/use-offline-readiness";
import { cn, getImageUrl } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settings-store";
import {
    IconCash,
    IconDotsVertical,
    IconHelp,
    IconHome,
    IconLoader2,
    IconLogout,
    IconRefresh,
    IconScan,
    IconWifi,
    IconWifiOff,
} from "@tabler/icons-react";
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

function getReadinessSummary(readiness?: OfflineReadinessState): {
    label: string;
    dotClass: string;
} {
    switch (readiness?.status) {
        case "ready":
            return {
                label: `Offline Siap (${readiness.productsCount.toLocaleString("id-ID")} produk lokal)`,
                dotClass: "bg-emerald-400",
            };
        case "partial":
            return {
                label: `Offline Parsial (${readiness.productsCount.toLocaleString("id-ID")} produk lokal)`,
                dotClass: "bg-amber-400",
            };
        case "not-ready":
            return {
                label: "Offline Belum Siap",
                dotClass: "bg-rose-400",
            };
        case "dev-mode":
            return {
                label: "Dev Mode",
                dotClass: "bg-blue-400",
            };
        case "checking":
            return {
                label: "Memeriksa kesiapan offline...",
                dotClass: "bg-slate-400",
            };
        default:
            return {
                label: "Status Offline",
                dotClass: "bg-emerald-400",
            };
    }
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

    const displayTitle = activeStore?.nama || appName;
    const isActivelySyncingCatalog = isCatalogSyncing || Boolean(catalogProgress?.isSyncing);
    const readinessSummary = getReadinessSummary(offlineReadiness);
    const networkTitle = !isOnline
        ? pendingCount > 0
            ? `Offline (${pendingCount} transaksi menunggu sinkronisasi) — Klik untuk detail`
            : `Offline • ${readinessSummary.label} — Klik untuk detail`
        : pendingCount > 0
            ? `Sinkronisasi ${pendingCount} Transaksi — Klik untuk melihat & kirim`
            : isActivelySyncingCatalog
                ? "Menyinkronkan katalog offline — Klik untuk detail"
                : `Online • ${readinessSummary.label} — Klik untuk detail`;

    return (
        <header className="bg-slate-900 text-white h-12 sm:h-11 px-2.5 sm:px-4 flex items-center justify-between gap-2 border-b border-slate-800 shrink-0">
            {/* Left: Single Brand / Store Label */}
            <div className="flex items-center gap-2 min-w-0 flex-1">
                <Show.When isTrue={Boolean(appLogo)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={appLogo} alt={displayTitle} className="h-6 w-auto shrink-0 rounded" />
                </Show.When>
                <Show.When isTrue={!appLogo}>
                    <IconScan size={18} className="text-emerald-400 shrink-0" />
                </Show.When>
                <span
                    className="font-bold text-xs sm:text-[13px] tracking-tight text-white truncate"
                    title={displayTitle}
                >
                    {displayTitle}
                </span>
                <Show.When isTrue={Boolean(transactionId)}>
                    <span className="hidden sm:inline-flex bg-emerald-700/80 text-emerald-100 text-[9px] font-bold px-2 py-0.5 rounded-full tracking-wider shrink-0">
                        TRX #{transactionId}
                    </span>
                </Show.When>
            </div>

            {/* Right: Shift, Desktop Actions, Unified Network Status & Mobile Overflow */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                {/* Cash Drawer / Shift */}
                <Button
                    id="topbar-cash-drawer-btn"
                    variant="ghost"
                    onClick={onInfoSesiClick}
                    aria-label={activeDrawerSession ? "Info Laci Kasir" : "Buka Shift Kasir"}
                    className={cn(
                        "text-[11px] font-bold h-9 sm:h-8 px-2.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors shrink-0",
                        activeDrawerSession
                            ? "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 hover:text-emerald-200 border border-emerald-500/20 hover:border-emerald-400/40"
                            : "bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 hover:text-amber-100 border border-amber-500/30 hover:border-amber-400/50"
                    )}
                >
                    {activeDrawerSession && (
                        <span
                            className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"
                            aria-hidden="true"
                        />
                    )}
                    <IconCash size={15} className="shrink-0" />
                    <span className="hidden md:inline">
                        {activeDrawerSession ? "Info Laci Kasir" : "Buka Shift Kasir"}
                    </span>
                    <span className="md:hidden">
                        {activeDrawerSession ? "Shift" : "Buka Shift"}
                    </span>
                </Button>

                {/* Desktop Secondary Actions */}
                <div className="hidden md:flex items-center gap-1">
                    <Button
                        id="btn-tutorial-help"
                        variant="ghost"
                        onClick={onTutorialClick}
                        title="Panduan Kasir"
                        aria-label="Panduan Kasir"
                        className="text-[11px] font-bold text-teal-400 hover:text-teal-300 hover:bg-teal-500/15 h-8 px-2 rounded-lg flex items-center gap-1.5 cursor-pointer bg-transparent border-none transition-colors"
                    >
                        <IconHelp size={15} />
                        <span className="hidden xl:inline">Panduan</span>
                    </Button>

                    <Show.When isTrue={hasAccessAdmin}>
                        <Button
                            variant="ghost"
                            onClick={onDashboardClick}
                            title="Dashboard Admin"
                            aria-label="Dashboard Admin"
                            className="text-[11px] font-bold text-slate-300 hover:text-white hover:bg-slate-800 h-8 px-2 rounded-lg flex items-center gap-1.5 cursor-pointer bg-transparent border-none transition-colors"
                        >
                            <IconHome size={15} />
                            <span className="hidden lg:inline">Admin</span>
                        </Button>
                    </Show.When>

                    <Button
                        variant="ghost"
                        onClick={onLogout}
                        title="Keluar"
                        aria-label="Keluar"
                        className="text-[11px] font-bold text-rose-400 hover:text-rose-300 hover:bg-rose-500/15 h-8 px-2 rounded-lg flex items-center gap-1.5 cursor-pointer bg-transparent border-none transition-colors"
                    >
                        <IconLogout size={15} />
                        <span className="hidden lg:inline">Keluar</span>
                    </Button>
                </div>

                {/* Unified Network + Offline Readiness Pill (Far Right) */}
                <div id="topbar-network-status" className="shrink-0">
                    {!isOnline ? (
                        <button
                            type="button"
                            onClick={onSyncClick}
                            className="h-9 sm:h-8 px-2 sm:px-2.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400 hover:bg-rose-500/25 hover:text-rose-200 flex items-center gap-1.5 text-[11px] font-bold cursor-pointer transition-colors outline-none"
                            title={networkTitle}
                            aria-label={networkTitle}
                        >
                            <IconWifiOff size={14} className="shrink-0" />
                            <span className="hidden sm:inline">Offline</span>
                            {pendingCount > 0 && (
                                <span className="bg-rose-500 text-white text-[10px] leading-none px-1.5 py-0.5 rounded-full">
                                    {pendingCount}
                                </span>
                            )}
                        </button>
                    ) : pendingCount > 0 ? (
                        <button
                            type="button"
                            onClick={onSyncClick}
                            disabled={isSyncing}
                            className="h-9 sm:h-8 px-2 sm:px-2.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 hover:text-amber-100 flex items-center gap-1.5 text-[11px] font-bold cursor-pointer disabled:opacity-60 transition-colors outline-none"
                            title={networkTitle}
                            aria-label={networkTitle}
                        >
                            <IconRefresh size={14} className={cn("shrink-0", isSyncing && "animate-spin")} />
                            <span className="hidden sm:inline">Sync</span>
                            <span>{pendingCount}</span>
                        </button>
                    ) : isActivelySyncingCatalog ? (
                        <button
                            type="button"
                            onClick={onSyncClick}
                            className="h-9 sm:h-8 px-2 sm:px-2.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 hover:text-emerald-100 flex items-center gap-1.5 text-[11px] font-bold cursor-pointer transition-colors outline-none"
                            title={networkTitle}
                            aria-label={networkTitle}
                        >
                            <IconLoader2 size={14} className="animate-spin shrink-0" />
                            <span>
                                {catalogProgress && catalogProgress.percent > 0
                                    ? `${catalogProgress.percent}%`
                                    : "Sync..."}
                            </span>
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={onSyncClick}
                            className="h-9 sm:h-8 px-2 sm:px-2.5 rounded-full bg-slate-800/80 border border-slate-700/80 hover:bg-slate-800 hover:border-slate-600 flex items-center gap-1.5 text-[11px] font-bold cursor-pointer transition-colors outline-none"
                            title={networkTitle}
                            aria-label={networkTitle}
                        >
                            <span
                                className={cn("w-1.5 h-1.5 rounded-full shrink-0", readinessSummary.dotClass)}
                                aria-hidden="true"
                            />
                            <IconWifi size={14} className="text-emerald-400 shrink-0" />
                            <span className="hidden sm:inline text-emerald-400">Online</span>
                        </button>
                    )}
                </div>

                {/* Mobile Compact Overflow Menu */}
                <div className="md:hidden shrink-0">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label="Menu Kasir"
                                className="h-9 w-9 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 aria-expanded:bg-slate-800 aria-expanded:text-white cursor-pointer"
                            >
                                <IconDotsVertical size={17} />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            className="w-44 bg-slate-900 border-slate-800 text-slate-200"
                        >
                            <DropdownMenuItem
                                onClick={onTutorialClick}
                                className="gap-2 py-2.5 text-teal-400 focus:bg-slate-800 focus:text-teal-300"
                            >
                                <IconHelp size={15} />
                                <span>Panduan Kasir</span>
                            </DropdownMenuItem>
                            {hasAccessAdmin && (
                                <DropdownMenuItem
                                    onClick={onDashboardClick}
                                    className="gap-2 py-2.5 text-slate-200 focus:bg-slate-800 focus:text-white"
                                >
                                    <IconHome size={15} />
                                    <span>Dashboard Admin</span>
                                </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator className="bg-slate-800" />
                            <DropdownMenuItem
                                onClick={onLogout}
                                className="gap-2 py-2.5 text-rose-400 focus:bg-rose-950/40 focus:text-rose-300"
                            >
                                <IconLogout size={15} />
                                <span>Keluar</span>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>
        </header>
    );
}
