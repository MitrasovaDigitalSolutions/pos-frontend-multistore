import type { Product } from "@/features/master/products/types";
import type {
    ProductionAdditionalCostInput,
    ProductionMaterialInput,
    ProductionOutputInput,
} from "../schemas/production-schema";
import type { ProductionAllocationMethod } from "../types";

export interface OutputBreakdown {
    index: number;
    productUid: string;
    productName: string;
    qtyGood: number;
    qtyReject: number;
    qtyKotor: number;
    hargaJualBasis: number;
    recommendedHpp: number;
    effectiveHpp: number;
    isOverridden: boolean;
    subtotalHppBagus: number;
    nilaiReject: number;
    marginKotorBahan: number;
}

export interface MaterialBreakdown {
    index: number;
    productUid: string;
    qty: number;
    hargaSatuan: number;
    subtotal: number;
    stokTersedia: number;
    sisaStok: number;
    nilaiSisa: number;
    isStokKurang: boolean;
}

export interface ProductionCalculationSummary {
    totalBiayaBahan: number;
    totalPengeluaranKasBatch: number;
    totalQtyGood: number;
    totalQtyReject: number;
    totalQtyKotor: number;
    totalAlokasiHpp: number;
    totalRejectLoss: number;
    weightedAvgHpp: number;
    minHpp: number;
    maxHpp: number;
    minSellPrice: number;
    maxSellPrice: number;
    avgMarginKotorBahan: number;
    minMarginKotorBahan: number;
    maxMarginKotorBahan: number;
    balanceDiff: number;
    isBalanced: boolean;
    hasInsufficientStock: boolean;
    outputBreakdowns: OutputBreakdown[];
    materialBreakdowns: MaterialBreakdown[];
}

export function resolveProductSellPrice(product?: Product | null): number {
    if (!product) return 0;
    const raw = product.harga_jual ?? product.harga ?? 0;
    return Number(raw) || 0;
}

export function resolveProductAverageCost(product?: Product | null): number {
    if (!product) return 0;
    const rawAvg = Number(product.harga_beli_avg);
    if (Number.isFinite(rawAvg) && rawAvg > 0) {
        return rawAvg;
    }
    return Number(product.harga_beli) || 0;
}

export function calculateAdditionalCostNominal(
    cost: Pick<ProductionAdditionalCostInput, "tipe_hitung" | "tarif" | "nominal">,
    totalQtyKotor: number,
): number {
    if (cost.tipe_hitung === "per_unit") {
        return Math.round((Number(cost.tarif) || 0) * Math.max(0, totalQtyKotor));
    }
    return Math.round(Number(cost.nominal) || 0);
}

interface CalculateProductionSummaryParams {
    materials: ProductionMaterialInput[];
    outputs: ProductionOutputInput[];
    additionalCosts: ProductionAdditionalCostInput[];
    productsMap: Record<string, Product>;
    manualHppOverrides?: Record<string, boolean>;
    metodeAlokasi?: ProductionAllocationMethod;
}

/**
 * Pure calculator matching ProductionService.php (decisions 6.1–6.8):
 * - Product HPP & reject loss are 100% derived from raw materials (totalBiayaBahan).
 * - Batch expenses (additionalCosts) are tracked separately as cash expenses.
 */
export function calculateProductionSummary({
    materials,
    outputs,
    additionalCosts,
    productsMap,
    manualHppOverrides = {},
    metodeAlokasi = "sales_value",
}: CalculateProductionSummaryParams): ProductionCalculationSummary {
    const materialBreakdowns: MaterialBreakdown[] = materials.map((item, index) => {
        const product = item?.product_uid ? productsMap[item.product_uid] : undefined;
        const qty = Number(item?.kuantitas) || 0;
        const hargaSatuan = Number(item?.harga_satuan) || resolveProductAverageCost(product);
        const subtotal = Math.round(qty * hargaSatuan);
        const stokTersedia = Number(product?.stok ?? 0);
        const rawSisa = stokTersedia - qty;
        const sisaStok = Number(Math.max(0, rawSisa).toFixed(4));
        const nilaiSisa = Math.round(sisaStok * hargaSatuan);
        const isStokKurang = qty > stokTersedia;

        return {
            index,
            productUid: item?.product_uid || "",
            qty,
            hargaSatuan,
            subtotal,
            stokTersedia,
            sisaStok,
            nilaiSisa,
            isStokKurang,
        };
    });

    const totalBiayaBahan = materialBreakdowns.reduce((sum, m) => sum + m.subtotal, 0);
    const hasInsufficientStock = materialBreakdowns.some((m) => m.isStokKurang);

    const outputPrep = outputs.map((o, index) => {
        const product = o?.product_uid ? productsMap[o.product_uid] : undefined;
        const qtyGood = Number(o?.kuantitas) || 0;
        const qtyReject = Number(o?.reject_kuantitas) || 0;
        const qtyKotor = qtyGood + qtyReject;
        const hargaJualBasis =
            o?.update_harga_jual && Number(o?.harga_jual_baru) > 0
                ? Number(o.harga_jual_baru)
                : resolveProductSellPrice(product);
        const salesWeight = qtyKotor * hargaJualBasis;

        return {
            index,
            item: o,
            product,
            qtyGood,
            qtyReject,
            qtyKotor,
            hargaJualBasis,
            salesWeight,
        };
    });

    const totalQtyGood = outputPrep.reduce((sum, e) => sum + e.qtyGood, 0);
    const totalQtyReject = outputPrep.reduce((sum, e) => sum + e.qtyReject, 0);
    const totalQtyKotor = totalQtyGood + totalQtyReject;
    const totalSalesWeight = outputPrep.reduce((sum, e) => sum + e.salesWeight, 0);

    const totalPengeluaranKasBatch = additionalCosts.reduce(
        (sum, c) => sum + calculateAdditionalCostNominal(c, totalQtyKotor),
        0,
    );

    const outputBreakdowns: OutputBreakdown[] = outputPrep.map((entry) => {
        const { index, item, product, qtyGood, qtyReject, qtyKotor, hargaJualBasis, salesWeight } = entry;

        let matPortion = 0;
        if (metodeAlokasi === "sales_value" && totalSalesWeight > 0) {
            matPortion = (salesWeight / totalSalesWeight) * totalBiayaBahan;
        } else if (totalQtyKotor > 0) {
            matPortion = (qtyKotor / totalQtyKotor) * totalBiayaBahan;
        }

        const recommendedHpp = qtyKotor > 0 ? Math.round(matPortion / qtyKotor) : 0;
        const isOverridden = Boolean(
            item?.product_uid &&
            manualHppOverrides[item.product_uid] &&
            Number(item?.hpp_satuan) > 0,
        );
        const effectiveHpp = isOverridden ? Math.round(Number(item.hpp_satuan)) : recommendedHpp;
        const subtotalHppBagus = Math.round(qtyGood * effectiveHpp);
        const nilaiReject = Math.round(qtyReject * effectiveHpp);
        const marginKotorBahan = hargaJualBasis - effectiveHpp;

        return {
            index,
            productUid: item?.product_uid || "",
            productName: product?.nama || "Produk Jadi",
            qtyGood,
            qtyReject,
            qtyKotor,
            hargaJualBasis,
            recommendedHpp,
            effectiveHpp,
            isOverridden,
            subtotalHppBagus,
            nilaiReject,
            marginKotorBahan,
        };
    });

    const totalAlokasiHpp = outputBreakdowns.reduce((sum, o) => sum + o.subtotalHppBagus, 0);
    const totalRejectLoss = outputBreakdowns.reduce((sum, o) => sum + o.nilaiReject, 0);

    const activeOutputs = outputBreakdowns.filter((o) => o.qtyKotor > 0);
    const hppValues = activeOutputs.map((o) => o.effectiveHpp);
    const sellPrices = outputBreakdowns.map((o) => o.hargaJualBasis).filter((v) => v > 0);
    const margins = activeOutputs.map((o) => o.marginKotorBahan);

    const weightedAvgHpp = totalQtyKotor > 0 ? Math.round(totalBiayaBahan / totalQtyKotor) : 0;
    const minHpp = hppValues.length > 0 ? Math.min(...hppValues) : 0;
    const maxHpp = hppValues.length > 0 ? Math.max(...hppValues) : 0;
    const minSellPrice = sellPrices.length > 0 ? Math.min(...sellPrices) : 0;
    const maxSellPrice = sellPrices.length > 0 ? Math.max(...sellPrices) : 0;
    const avgMarginKotorBahan =
        margins.length > 0
            ? Math.round(
                  activeOutputs.reduce((sum, o) => sum + o.marginKotorBahan * o.qtyKotor, 0) /
                      Math.max(totalQtyKotor, 1),
              )
            : 0;
    const minMarginKotorBahan = margins.length > 0 ? Math.min(...margins) : 0;
    const maxMarginKotorBahan = margins.length > 0 ? Math.max(...margins) : 0;

    const maxRoundingTolerance = Math.max(
        Math.ceil(totalQtyKotor * 0.5) + outputBreakdowns.length,
        1,
    );
    const balanceDiff = Math.abs(totalBiayaBahan - (totalAlokasiHpp + totalRejectLoss));
    const isBalanced =
        totalBiayaBahan > 0 &&
        totalQtyKotor > 0 &&
        balanceDiff <= maxRoundingTolerance;

    return {
        totalBiayaBahan,
        totalPengeluaranKasBatch,
        totalQtyGood,
        totalQtyReject,
        totalQtyKotor,
        totalAlokasiHpp,
        totalRejectLoss,
        weightedAvgHpp,
        minHpp,
        maxHpp,
        minSellPrice,
        maxSellPrice,
        avgMarginKotorBahan,
        minMarginKotorBahan,
        maxMarginKotorBahan,
        balanceDiff,
        isBalanced,
        hasInsufficientStock,
        outputBreakdowns,
        materialBreakdowns,
    };
}
