import { z } from "zod";

export const unitConversionSchema = z.object({
    unit_name: z
        .string()
        .trim()
        .min(1, "Nama satuan wajib diisi")
        .max(255, "Maksimal 255 karakter"),
    multiplier: z.coerce
        .number()
        .finite("Faktor pengali tidak valid")
        .gt(0, "Faktor pengali harus lebih dari 0")
        .max(1_000_000, "Faktor pengali terlalu besar"),
    selling_price: z.preprocess(
        (val) => (val === "" || val === null || val === undefined ? null : val),
        z.coerce
            .number()
            .finite("Harga jual tidak valid")
            .min(0, "Harga jual minimal 0")
            .max(1_000_000_000_000, "Harga jual terlalu besar")
            .nullable()
            .optional()
    ),
});

export type UnitConversionFormValues = z.infer<typeof unitConversionSchema>;
