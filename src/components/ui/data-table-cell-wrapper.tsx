"use client";

import * as React from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface DataTableCellWrapperProps {
    children: React.ReactNode;
}

function findOverflowingText(container: HTMLElement | null): string | null {
    if (!container) return null;

    // Skip if cell already renders its own TruncatedText, TooltipTrigger, or interactive form control
    if (
        container.querySelector(
            "[data-truncated-text], [data-radix-tooltip-trigger], input, textarea, select, [contenteditable='true']"
        )
    ) {
        return null;
    }

    const candidates: HTMLElement[] = [
        container,
        ...Array.from(container.querySelectorAll<HTMLElement>("span, p, div")),
    ];

    const isOverflowing = candidates.some(
        (el) => el.scrollWidth > el.clientWidth + 1
    );
    if (!isOverflowing) return null;

    const text = container.textContent?.trim() ?? "";
    return text.length > 0 ? text : null;
}

export function DataTableCellWrapper({ children }: DataTableCellWrapperProps) {
    const containerRef = React.useRef<HTMLDivElement | null>(null);
    const [tooltipText, setTooltipText] = React.useState<string | null>(null);
    const [open, setOpen] = React.useState(false);

    const handleMouseEnter = () => {
        const text = findOverflowingText(containerRef.current);
        if (text) {
            setTooltipText(text);
            setOpen(true);
        } else {
            setOpen(false);
        }
    };

    const handleMouseLeave = () => {
        setOpen(false);
    };

    const handleOpenChange = (nextOpen: boolean) => {
        if (!nextOpen) {
            setOpen(false);
            return;
        }
        const text = findOverflowingText(containerRef.current);
        if (text) {
            setTooltipText(text);
            setOpen(true);
        } else {
            setOpen(false);
        }
    };

    return (
        <Tooltip open={open && Boolean(tooltipText)} onOpenChange={handleOpenChange}>
            <TooltipTrigger asChild>
                <div
                    ref={containerRef}
                    onMouseEnter={handleMouseEnter}
                    onMouseLeave={handleMouseLeave}
                    className="min-w-0 max-w-full overflow-hidden text-ellipsis"
                >
                    {children}
                </div>
            </TooltipTrigger>
            {tooltipText && (
                <TooltipContent
                    side="top"
                    align="start"
                    className="max-w-sm whitespace-normal break-words leading-relaxed"
                >
                    {tooltipText}
                </TooltipContent>
            )}
        </Tooltip>
    );
}
