import { PriceRadarPage } from "@/features/pricing/components/radar/price-radar-page";

export const metadata = {
    title: "Radar Rekomendasi Harga — Manufaktur",
    description:
        "Pantau rekomendasi harga jual berbasis full cost 30 hari terakhir dan identifikasi produk yang marginnya tertekan.",
};

export default function AdminPriceRecommendationsPage() {
    return <PriceRadarPage />;
}
