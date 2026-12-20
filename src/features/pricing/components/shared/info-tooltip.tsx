"use client";

import type React from "react";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { IconAlertTriangle, IconInfoCircle } from "@tabler/icons-react";

interface InfoTooltipProps {
    content: React.ReactNode;
    variant?: "info" | "warning";
    label?: string;
    ariaLabel?: string;
    side?: "top" | "bottom" | "left" | "right";
    testId?: string;
}

export function InfoTooltip({
    content,
    variant = "info",
    label,
    ariaLabel = "Informasi",
    side = "top",
    testId,
}: InfoTooltipProps) {
    const isWarning = variant === "warning";

    return (
        <TooltipProvider delayDuration={120}>
            <Tooltip>
                <TooltipTrigger asChild>
                    <button
                        type="button"
                        aria-label={ariaLabel}
                        data-testid={testId}
                        onClick={(e) => e.stopPropagation()}
                        onPointerDown={(e) => e.stopPropagation()}
                        className={
                            label
                                ? `inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border transition-colors cursor-help shrink-0 ${
                                      isWarning
                                          ? "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
                                          : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/70"
                                  }`
                                : `inline-flex items-center justify-center w-5 h-5 rounded-full transition-colors cursor-help shrink-0 ${
                                      isWarning
                                          ? "text-amber-600 hover:bg-amber-50"
                                          : "text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                                  }`
                        }
                    >
                        {isWarning ? (
                            <IconAlertTriangle size={13} />
                        ) : (
                            <IconInfoCircle size={14} />
                        )}
                        {label && <span>{label}</span>}
                    </button>
                </TooltipTrigger>
                <TooltipContent
                    side={side}
                    className="max-w-xs text-[11px] leading-relaxed bg-slate-900 text-white px-3 py-2 rounded-lg"
                >
                    {content}
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}
