"use client";

import {
    IconAlertTriangle,
    IconCalendarOff,
    IconClock,
    IconRefresh,
    IconShieldCheck,
    IconShieldOff,
    IconShieldX,
    IconSparkles,
} from "@tabler/icons-react";
import type { LicenseStatus } from "../types";
import { getLicenseTimeMetrics } from "../utils/license-time";
import {
    BUSINESS_PRESET_SHORT_LABELS,
    LICENSE_STATUS_LABELS,
    SUBSCRIPTION_TYPE_LABELS,
} from "../constants/license-constants";
import { formatDate } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { LicenseKeyMaskedChip } from "./license-key-masked-chip";
import { LicenseHeroCountdown } from "./license-hero-countdown";

interface LicenseHeroCardProps {
    data: LicenseStatus;
    onRenewClick: () => void;
    onActivateClick: () => void;
}

/**
 * Clean, flat, Stripe/Linear-style License Hero summary card.
 * Two clear zones: main status/progress body + subtle key & CTA footer strip.
 */
export function LicenseHeroCard({
    data,
    onRenewClick,
    onActivateClick,
}: LicenseHeroCardProps) {
    const formattedExpiry = data.expires_at
        ? formatDate(data.expires_at, "d MMM yyyy")
        : null;

    const isActive = data.status === "active";
    const isGrace = data.status === "grace_period";
    const isSuspended = data.status === "suspended";
    const isNotActivated = data.status === "not_activated";

    // Dynamic metrics for remaining time and thresholds
    const timeMetrics = getLicenseTimeMetrics(data);
    const { isExpired, isLastDay, effectiveDays, progressPercent, urgencyLevel } = timeMetrics;

    const isCritical = urgencyLevel === "critical" || urgencyLevel === "expired" || isSuspended || isGrace;
    const isWarning = urgencyLevel === "warning" && !isCritical;

    const accentBarColor = isCritical
        ? "bg-rose-500"
        : isWarning
            ? "bg-amber-400"
            : isActive
                ? "bg-emerald-500"
                : "bg-slate-300";

    const barGradient = isCritical
        ? "bg-rose-500"
        : isWarning
            ? "bg-amber-400"
            : "bg-emerald-500";

    const meterIconColor = isCritical
        ? "text-rose-500"
        : isWarning
            ? "text-amber-500"
            : "text-emerald-600";

    const meterTextColor = isCritical
        ? "text-rose-600 font-extrabold"
        : isWarning
            ? "text-amber-700 font-extrabold"
            : "text-slate-900 font-extrabold";

    const subscriptionTypeLabel = data.subscription_type
        ? SUBSCRIPTION_TYPE_LABELS[data.subscription_type] ?? data.subscription_type
        : null;
    const businessPresetLabel = data.business_type
        ? BUSINESS_PRESET_SHORT_LABELS[data.business_type] ?? data.business_type
        : null;

    const showRenewCta =
        (isExpired || !data.can_operate || isLastDay || effectiveDays <= 3) &&
        !isSuspended &&
        !isNotActivated;

    return (
        <div
            className={cn(
                "relative w-full rounded-2xl border bg-white shadow-2xs overflow-hidden transition-colors",
                isCritical
                    ? "border-rose-200/90"
                    : isWarning
                        ? "border-amber-200/90"
                        : "border-slate-200/80"
            )}
        >
            {/* Thin Top Accent Bar */}
            <div className={cn("h-[3px] w-full", accentBarColor)} aria-hidden="true" />

            {/* Zone 1: Main Body */}
            <div className="p-3.5 sm:p-4 space-y-3">
                {/* Clean Header Row: Icon + Title/Meta + Single Status Badge */}
                <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div
                            className={cn(
                                "w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border",
                                isActive
                                    ? "bg-emerald-50 border-emerald-100 text-emerald-600"
                                    : isGrace || isExpired || isSuspended
                                        ? "bg-rose-50 border-rose-100 text-rose-600"
                                        : "bg-slate-100 border-slate-200 text-slate-500"
                            )}
                        >
                            {isActive ? (
                                <IconShieldCheck size={19} />
                            ) : isGrace ? (
                                <IconClock size={19} />
                            ) : isExpired ? (
                                <IconCalendarOff size={19} />
                            ) : isSuspended ? (
                                <IconShieldX size={19} />
                            ) : (
                                <IconShieldOff size={19} />
                            )}
                        </div>

                        <div className="min-w-0 flex-1">
                            <h2 className="text-sm sm:text-[15px] font-extrabold text-slate-900 tracking-tight truncate leading-snug">
                                Point of Sales
                            </h2>
                            <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5 leading-snug">
                                <span className="font-semibold text-slate-700">
                                    {data.instance_name || "Cloud Point of Sales"}
                                </span>
                                {subscriptionTypeLabel && (
                                    <>
                                        <span className="mx-1.5 text-slate-300">·</span>
                                        <span>{subscriptionTypeLabel}</span>
                                    </>
                                )}
                                {businessPresetLabel && (
                                    <>
                                        <span className="mx-1.5 text-slate-300">·</span>
                                        <span>{businessPresetLabel}</span>
                                    </>
                                )}
                            </p>
                        </div>
                    </div>

                    {/* Single Semantic Status Pill */}
                    <span
                        className={cn(
                            "inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-bold tracking-wide shrink-0 whitespace-nowrap",
                            isActive
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200/80"
                                : isGrace || isExpired || isSuspended
                                    ? "bg-rose-50 text-rose-700 border-rose-200/80"
                                    : "bg-slate-100 text-slate-600 border-slate-200"
                        )}
                    >
                        {isActive && (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        )}
                        {isGrace && <IconAlertTriangle size={11} className="text-rose-600" />}
                        {(isExpired || isSuspended) && <IconShieldX size={11} className="text-rose-600" />}
                        <span>{LICENSE_STATUS_LABELS[data.status] ?? data.status}</span>
                    </span>
                </div>

                {/* Flat Quota & Progress Section (no nested inner card box) */}
                {(data.days_remaining !== null || data.expires_at !== null) && (
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-slate-700 flex items-center gap-1.5 text-[11px] sm:text-xs min-w-0">
                                <IconClock
                                    size={13}
                                    className={cn("shrink-0", meterIconColor)}
                                />
                                <span className="truncate">
                                    {isExpired ? (
                                        <span className="text-rose-600 font-bold">Masa berlaku berakhir</span>
                                    ) : isLastDay ? (
                                        <LicenseHeroCountdown expiresAt={data.expires_at} />
                                    ) : (
                                        <>
                                            Tersisa{" "}
                                            <strong className={meterTextColor}>
                                                {`${effectiveDays} hari`}
                                            </strong>
                                        </>
                                    )}
                                </span>
                            </span>

                            {formattedExpiry && (
                                <span className="text-[11px] text-slate-500 font-medium tabular-nums shrink-0 whitespace-nowrap">
                                    Jatuh tempo <strong className="text-slate-800 font-semibold">{formattedExpiry}</strong>
                                </span>
                            )}
                        </div>

                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                                style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
                                className={cn("h-full rounded-full transition-all duration-300", barGradient)}
                            />
                        </div>

                        {isGrace && data.grace_days_remaining > 0 && (
                            <p className="text-[11px] font-medium text-rose-600 leading-snug pt-0.5">
                                Akses kasir akan dibatasi dalam {data.grace_days_remaining} hari jika belum diperbarui.
                            </p>
                        )}
                    </div>
                )}

                {isSuspended && (
                    <div className="px-3 py-2 rounded-xl bg-rose-50/80 border border-rose-200/70 text-[11px] font-medium text-rose-700 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                        <span>Akses aplikasi saat ini ditangguhkan oleh server pusat.</span>
                        <a
                            href="mailto:support@mitrasovapos.my.id"
                            className="font-bold underline hover:text-rose-900 shrink-0"
                        >
                            Hubungi Dukungan →
                        </a>
                    </div>
                )}
            </div>

            {/* Zone 2: Sleek Footer Strip (Inline Key + CTA) */}
            <div className="px-3.5 sm:px-4 py-2.5 bg-slate-50/70 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <LicenseKeyMaskedChip
                    licenseKey={data.license_key}
                    variant="inline"
                    className="w-full sm:w-auto"
                />

                <div className="w-full sm:w-auto shrink-0">
                    {showRenewCta && (
                        <button
                            type="button"
                            onClick={onRenewClick}
                            className="w-full sm:w-auto justify-center h-9 sm:h-8 px-3.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                            <IconRefresh size={13} className="stroke-[2.2]" />
                            <span>Perbarui Langganan</span>
                        </button>
                    )}
                    {isNotActivated && (
                        <button
                            type="button"
                            onClick={onActivateClick}
                            className="w-full sm:w-auto justify-center h-9 sm:h-8 px-3.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                            <IconSparkles size={13} />
                            <span>Aktivasi License Key</span>
                        </button>
                    )}
                    {isActive && !showRenewCta && (
                        <button
                            type="button"
                            onClick={onActivateClick}
                            className="w-full sm:w-auto justify-center h-9 sm:h-8 px-3.5 rounded-lg text-xs font-bold border border-slate-200/90 bg-white hover:bg-slate-100 active:bg-slate-200 text-slate-700 cursor-pointer transition-colors"
                        >
                            Ganti License Key
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
