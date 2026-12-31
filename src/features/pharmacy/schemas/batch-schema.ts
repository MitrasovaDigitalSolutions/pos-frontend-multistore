import { z } from "zod";

export const batchFormSchema = z.object({
    batch_number: z
        .string()
        .trim()
        .min(1, "Nomor batch wajib diisi")
        .max(50, "Nomor batch maksimal 50 karakter"),
    expired_date: z
        .string()
        .trim()
        .min(1, "Tanggal kadaluarsa wajib diisi")
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
    stock: z.coerce
        .number()
        .finite("Stok tidak valid")
        .min(0, "Stok tidak boleh negatif")
        .max(1_000_000_000, "Stok melebihi batas")
        .default(0),
    status: z.enum(["active", "depleted", "expired"]).default("active"),
});

export type BatchFormValues = z.infer<typeof batchFormSchema>;
