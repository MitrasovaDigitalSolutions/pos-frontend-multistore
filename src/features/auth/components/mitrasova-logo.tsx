import * as React from "react";

interface MsdsLogoProps {
    className?: string;
    variant?: "square" | "wordmark";
}

export function MsdsLogo({
    className = "h-10 w-auto",
    variant = "square",
}: MsdsLogoProps) {
    const src =
        variant === "wordmark"
            ? "/logo/msds-wordmark.png"
            : "/logo/logo.png";

    return (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
            src={src}
            alt="MSDS POS"
            className={className}
        />
    );
}

export const MitrasovaLogo = MsdsLogo;
