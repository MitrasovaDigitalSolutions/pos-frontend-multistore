"use client";

import { useEffect, useRef, useState } from "react";
import { NumberInput } from "@/components/ui/number-input";
import { cn } from "@/lib/utils";

interface SaleItemPriceInputProps {
    productUid: string;
    value: number;
    onCommit: (productUid: string, newPrice: number) => void;
    className?: string;
}

const PRICE_DEBOUNCE_MS = 500;

export function SaleItemPriceInput({
    productUid,
    value,
    onCommit,
    className,
}: SaleItemPriceInputProps) {
    const [prevExternalValue, setPrevExternalValue] = useState(value);
    const [draft, setDraft] = useState(value);

    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const lastCommittedRef = useRef(value);
    const latestDraftRef = useRef(value);
    const onCommitRef = useRef(onCommit);
    const productUidRef = useRef(productUid);

    useEffect(() => {
        onCommitRef.current = onCommit;
        productUidRef.current = productUid;
    }, [onCommit, productUid]);

    if (value !== prevExternalValue) {
        setPrevExternalValue(value);
        setDraft(value);
    }

    useEffect(() => {
        lastCommittedRef.current = value;
        latestDraftRef.current = value;
    }, [value]);

    const flushCommit = (nextPrice: number) => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        if (nextPrice === lastCommittedRef.current) return;
        lastCommittedRef.current = nextPrice;
        onCommitRef.current(productUidRef.current, nextPrice);
    };

    useEffect(() => {
        return () => {
            if (timerRef.current) {
                clearTimeout(timerRef.current);
                timerRef.current = null;
                if (latestDraftRef.current !== lastCommittedRef.current) {
                    lastCommittedRef.current = latestDraftRef.current;
                    onCommitRef.current(productUidRef.current, latestDraftRef.current);
                }
            }
        };
    }, []);

    const handleChange = (val: number | null) => {
        const normalized = val ?? 0;
        setDraft(normalized);
        latestDraftRef.current = normalized;

        if (timerRef.current) {
            clearTimeout(timerRef.current);
        }
        timerRef.current = setTimeout(() => {
            flushCommit(normalized);
        }, PRICE_DEBOUNCE_MS);
    };

    return (
        <div className={cn("flex items-center gap-1", className)}>
            <span className="text-[11px] text-slate-400 font-medium shrink-0">Rp</span>
            <NumberInput
                value={draft}
                onChange={handleChange}
                onBlur={() => flushCommit(latestDraftRef.current)}
                min={0}
                allowNegative={false}
                className="h-9 sm:h-8 w-full sm:w-28 text-right text-xs font-bold border-slate-200 rounded-lg px-2"
            />
        </div>
    );
}
