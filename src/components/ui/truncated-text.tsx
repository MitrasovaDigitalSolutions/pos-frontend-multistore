"use client";

import * as React from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export interface TruncatedTextProps {
    text?: string | number | null;
    children?: React.ReactNode;
    fallback?: string;
    tooltipContent?: React.ReactNode;
    className?: string;
    tooltipClassName?: string;
    side?: "top" | "bottom" | "left" | "right";
    align?: "start" | "center" | "end";
    alwaysShowTooltip?: boolean;
    as?: "span" | "p" | "div";
}

function checkElementOverflow(el: HTMLElement | null): boolean {
    if (!el) return false;
    return el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
}

export function TruncatedText({
    text,
    children,
    fallback = "-",
    tooltipContent,
    className,
    tooltipClassName,
    side = "top",
    align = "start",
    alwaysShowTooltip = false,
    as: Tag = "span",
}: TruncatedTextProps) {
    const ref = React.useRef<HTMLElement | null>(null);
    const [open, setOpen] = React.useState(false);

    const hasTextValue = text !== null && text !== undefined && String(text) !== "";
    const content = children ?? (hasTextValue ? String(text) : fallback);
    const resolvedTooltip = tooltipContent ?? (hasTextValue ? String(text) : null);
    const canShowTooltip = resolvedTooltip !== null && resolvedTooltip !== "";

    const handleInspectAndOpen = React.useCallback(
        (nextOpen: boolean) => {
            if (!nextOpen) {
                setOpen(false);
                return;
            }
            if (!canShowTooltip) {
                setOpen(false);
                return;
            }
            if (alwaysShowTooltip || checkElementOverflow(ref.current)) {
                setOpen(true);
            } else {
                setOpen(false);
            }
        },
        [alwaysShowTooltip, canShowTooltip]
    );

    const handleMouseEnter = () => {
        if (!canShowTooltip) return;
        if (alwaysShowTooltip || checkElementOverflow(ref.current)) {
            setOpen(true);
        }
    };

    const handleMouseLeave = () => {
        setOpen(false);
    };

    const setNodeRef = React.useCallback((node: HTMLElement | null) => {
        ref.current = node;
    }, []);

    return (
        <Tooltip open={open} onOpenChange={handleInspectAndOpen}>
            <TooltipTrigger asChild>
                <Tag
                    ref={setNodeRef}
                    data-truncated-text="true"
                    onMouseEnter={handleMouseEnter}
                    onMouseLeave={handleMouseLeave}
                    onFocus={handleMouseEnter}
                    onBlur={handleMouseLeave}
                    className={cn("block truncate min-w-0", className)}
                >
                    {content}
                </Tag>
            </TooltipTrigger>
            {canShowTooltip && (
                <TooltipContent
                    side={side}
                    align={align}
                    className={cn(
                        "max-w-sm whitespace-normal break-words leading-relaxed",
                        tooltipClassName
                    )}
                >
                    {resolvedTooltip}
                </TooltipContent>
            )}
        </Tooltip>
    );
}
