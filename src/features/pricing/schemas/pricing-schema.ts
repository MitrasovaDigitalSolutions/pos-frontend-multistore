import { z } from "zod";

export const applyFinalPriceSchema = z.object({
    final_selling_price: z
        .number({ error: "Harga jual final harus berupa angka" })
        .min(1, "Harga jual final minimal Rp 1"),
    catatan: z
        .string()
        .max(255, "Catatan maksimal 255 karakter")
        .optional(),
});

export const calculationParamsSchema = z.object({
    margin_mode: z.enum(["preserve_net_margin", "apply_master_margin"]),
    target_margin_percent: z
        .number({ error: "Target margin harus berupa angka" })
        .min(-99, "Target margin minimal -99%")
        .max(1000, "Target margin maksimal 1000%")
        .nullable()
        .optional(),
    rounding_step: z.union([
        z.literal(1),
        z.literal(100),
        z.literal(500),
        z.literal(1000),
    ]),
    min_change_threshold: z
        .number({ error: "Batas perubahan stabil harus berupa angka" })
        .min(0, "Batas perubahan minimal Rp 0"),
    lookback_days: z
        .number({ error: "Rentang evaluasi harus berupa angka bulat" })
        .int("Rentang evaluasi harus bilangan bulat")
        .min(7, "Rentang evaluasi minimal 7 hari")
        .max(365, "Rentang evaluasi maksimal 365 hari"),
});

export type ApplyFinalPriceFormValues = z.infer<typeof applyFinalPriceSchema>;
export type CalculationParamsFormValues = z.infer<typeof calculationParamsSchema>;
