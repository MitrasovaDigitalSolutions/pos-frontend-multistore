"use client";

import { NumberStepperInput } from "@/components/ui/number-stepper-input";
import React, { memo, useState } from "react";

interface OpnameQtyInputProps {
    itemUid: string;
    productUid: string;
    stokFisik: number;
    onUpdateQty: (itemUid: string, qty: number) => void;
    onFocusBarcode?: () => void;
    size?: "sm" | "md";
}

export const OpnameQtyInput = memo(function OpnameQtyInput({
    itemUid,
    productUid,
    stokFisik,
    onUpdateQty,
    onFocusBarcode,
    size = "sm",
}: OpnameQtyInputProps) {
    const [prevStokFisik, setPrevStokFisik] = useState<number>(stokFisik);
    const [localQty, setLocalQty] = useState<number>(stokFisik);

    // Adjust state during render when prop changes (avoids useEffect cascading renders)
    if (prevStokFisik !== stokFisik) {
        setPrevStokFisik(stokFisik);
        setLocalQty(stokFisik);
    }

    const handleCommit = (qtyToCommit: number) => {
        const validQty = Math.max(0, qtyToCommit);
        if (validQty !== stokFisik) {
            onUpdateQty(itemUid, validQty);
        }
    };

    const handleBlur = () => {
        handleCommit(localQty);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter") {
            e.preventDefault();
            handleCommit(localQty);
            (e.target as HTMLInputElement).blur();
            onFocusBarcode?.();
        }
    };

    return (
        <NumberStepperInput
            id={`opname-qty-${productUid}`}
            value={localQty}
            onChange={(val) => setLocalQty(Math.max(0, val))}
            onStepChange={(val) => {
                const next = Math.max(0, val);
                setLocalQty(next);
                handleCommit(next);
            }}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            allowDecimal={false}
            allowNegative={false}
            allowZeroInput={true}
            min={0}
            size={size}
            inputClassName={size === "sm" ? "w-14" : "w-16"}
            aria-label="Stok fisik"
        />
    );
});
