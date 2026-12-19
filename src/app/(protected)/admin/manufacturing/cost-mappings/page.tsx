import { CostMappingBoard } from "@/features/pricing/components/cost-mapping/cost-mapping-board";

export const metadata = {
    title: "Pemetaan Biaya Harga — Manufaktur",
    description:
        "Kelompokkan kategori pengeluaran ke dalam lapisan biaya proses per batch dan operasional bulanan untuk perhitungan rekomendasi harga jual.",
};

export default function AdminPricingCostMappingsPage() {
    return <CostMappingBoard />;
}
