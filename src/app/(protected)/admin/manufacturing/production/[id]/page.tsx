import { ProductionReviewPage } from "@/features/production/components/review/production-review-page";

export const metadata = {
    title: "Ringkasan Batch Produksi — Manufaktur",
    description: "Ringkasan mutasi stok, sisa bahan, HPP bahan baku, rugi reject, dan pengeluaran kas batch produksi.",
};

export default async function AdminManufacturingProductionDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return <ProductionReviewPage productionUid={id} />;
}
