import { ProductPricingWorkspace } from "@/features/pricing/components/detail/product-pricing-workspace";

export const metadata = {
    title: "Kalkulasi & Simulasi Harga Produk — Manufaktur",
    description:
        "Analisis 3 lapisan biaya, simulasi margin dan pembulatan, penetapan harga jual final, serta grafik tren biaya dan log perubahan harga.",
};

export default async function AdminPriceRecommendationDetailPage({
    params,
}: {
    params: Promise<{ uid: string }>;
}) {
    const { uid } = await params;
    return <ProductPricingWorkspace productUid={uid} />;
}
