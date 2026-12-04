import type { Metadata } from "next";
import { LicenseStandalonePage } from "@/features/license/components/license-standalone-page";

export const metadata: Metadata = {
    title: "Kelola Langganan — MSDS POS",
    description: "Kelola lisensi, perpanjang paket langganan, add-on aktif, dan riwayat tagihan MSDS POS.",
};

export default function LicensesPage() {
    return <LicenseStandalonePage />;
}
