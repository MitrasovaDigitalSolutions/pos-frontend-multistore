import { z } from "zod";

export const productBatchInfoSchema = z.object({
    id_batch: z.string().optional(),
    batch_uid: z.string().optional(),
    uid: z.string().optional(),
    batch_number: z.string().trim(),
    qty_batch: z.coerce.number().finite().optional(),
    current_stock: z.coerce.number().finite(),
    tanggal_terima: z.string().optional().nullable(),
    tanggal_kedaluarsa: z.string().optional().nullable(),
    expired_date: z.string().optional().nullable(),
});

export const compoundedIngredientSchema = z.object({
    product_uid: z.string().trim().min(1, "Produk bahan wajib dipilih"),
    nama_produk: z.string().trim().min(1, "Nama bahan wajib ada"),
    kuantitas: z.coerce
        .number()
        .finite("Jumlah bahan tidak valid")
        .positive("Jumlah bahan harus lebih dari 0")
        .max(100_000, "Jumlah bahan terlalu besar"),
    base_kuantitas: z.coerce.number().finite().optional(),
    dosis_per_kemasan: z.string().trim().max(100).optional().nullable(),
    harga_satuan: z.coerce.number().finite().min(0),
    subtotal: z.coerce.number().finite().min(0),
    stok_tersedia: z.coerce.number().finite().optional(),
    satuan: z.string().optional(),
    batches: z.array(productBatchInfoSchema).optional(),
});

export const compoundedItemFormSchema = z.object({
    nama_racikan: z
        .string()
        .trim()
        .min(1, "Nama racikan wajib diisi")
        .max(100, "Maksimal 100 karakter"),
    jenis_racikan: z.string().trim().min(1, "Bentuk sediaan wajib dipilih"),
    jumlah_kemasan: z.coerce
        .number()
        .finite("Jumlah kemasan tidak valid")
        .int("Jumlah kemasan harus bilangan bulat")
        .min(1, "Jumlah kemasan minimal 1")
        .max(10_000, "Jumlah kemasan maksimal 10.000"),
    aturan_pakai: z
        .string()
        .trim()
        .min(1, "Aturan pakai (signa) wajib diisi")
        .max(150, "Maksimal 150 karakter"),
    tuslah_fee: z.coerce
        .number()
        .finite("Biaya tuslah tidak valid")
        .min(0, "Biaya tuslah tidak boleh negatif")
        .max(100_000_000, "Biaya tuslah terlalu besar")
        .default(0),
    embalase_fee: z.coerce
        .number()
        .finite("Biaya embalase tidak valid")
        .min(0, "Biaya embalase tidak boleh negatif")
        .max(100_000_000, "Biaya embalase terlalu besar")
        .default(0),
    total_harga: z.coerce.number().finite().min(0).default(0),
    ingredients: z
        .array(compoundedIngredientSchema)
        .min(1, "Minimal harus ada 1 bahan obat penyusun")
        .refine(
            (items) => new Set(items.map((item) => item.product_uid)).size === items.length,
            { message: "Bahan obat tidak boleh duplikat dalam satu racikan" }
        ),
    notes: z.string().trim().max(255).optional().nullable(),
});

export const templateIngredientSchema = z.object({
    product_uid: z.string().trim().min(1, "Produk bahan wajib dipilih"),
    nama_produk: z.string().trim().min(1, "Nama bahan wajib ada"),
    kuantitas: z.coerce
        .number()
        .finite("Jumlah bahan tidak valid")
        .positive("Jumlah bahan harus lebih dari 0")
        .max(100_000, "Jumlah bahan terlalu besar"),
    dosis: z.string().trim().max(100).optional(),
    satuan: z.string().optional(),
    harga: z.coerce.number().finite().min(0).optional(),
    subtotal: z.coerce.number().finite().min(0).optional(),
});

export const templateFormSchema = z.object({
    nama_racikan: z
        .string()
        .trim()
        .min(1, "Nama racikan wajib diisi")
        .max(100, "Maksimal 100 karakter"),
    jenis_racikan: z.string().trim().min(1, "Bentuk sediaan wajib dipilih"),
    aturan_pakai: z.string().trim().max(150, "Maksimal 150 karakter").default(""),
    tuslah_fee: z.coerce
        .number()
        .finite("Biaya tuslah tidak valid")
        .min(0, "Biaya tuslah tidak boleh negatif")
        .max(100_000_000, "Biaya tuslah terlalu besar")
        .default(0),
    embalase_fee: z.coerce
        .number()
        .finite("Biaya embalase tidak valid")
        .min(0, "Biaya embalase tidak boleh negatif")
        .max(100_000_000, "Biaya embalase terlalu besar")
        .default(0),
    ingredients: z
        .array(templateIngredientSchema)
        .min(1, "Minimal harus ada 1 bahan obat penyusun template racikan")
        .refine(
            (items) => new Set(items.map((item) => item.product_uid)).size === items.length,
            { message: "Bahan obat tidak boleh duplikat dalam satu template" }
        ),
});

export type CompoundedIngredientValues = z.infer<typeof compoundedIngredientSchema>;
export type CompoundedItemFormValues = z.infer<typeof compoundedItemFormSchema>;
export type TemplateFormSchemaValues = z.infer<typeof templateFormSchema>;
