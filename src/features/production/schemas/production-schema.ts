import { z } from "zod";
import { PRODUCTION_DEFAULT_ALLOCATION_METHOD } from "../constants/production-constants";

export const productionMaterialSchema = z.object({
    product_uid: z.string().trim().min(1, "Bahan baku wajib dipilih"),
    kuantitas: z.coerce
        .number()
        .finite("Kuantitas bahan tidak valid")
        .positive("Kuantitas bahan harus lebih dari 0"),
    harga_satuan: z.coerce
        .number()
        .finite("Harga satuan tidak valid")
        .min(0, "Harga satuan tidak boleh negatif")
        .optional()
        .nullable(),
    keterangan: z.string().trim().max(255, "Keterangan maksimal 255 karakter").nullable().optional(),
});

export const productionOutputSchema = z
    .object({
        product_uid: z.string().trim().min(1, "Barang jadi wajib dipilih"),
        kuantitas: z.coerce
            .number()
            .finite("Kuantitas bagus tidak valid")
            .min(0, "Kuantitas bagus tidak boleh negatif"),
        reject_kuantitas: z.coerce
            .number()
            .finite("Kuantitas reject tidak valid")
            .min(0, "Kuantitas reject tidak boleh negatif")
            .default(0),
        hpp_satuan: z.coerce
            .number()
            .finite("HPP satuan tidak valid")
            .min(0, "HPP satuan tidak boleh negatif")
            .optional()
            .nullable(),
        update_harga_jual: z.boolean().optional().default(false),
        harga_jual_baru: z.coerce.number().finite().min(0).optional().nullable(),
        margin_baru: z.coerce.number().finite().min(0).optional().nullable(),
    })
    .refine(
        (output) => Number(output.kuantitas || 0) + Number(output.reject_kuantitas || 0) > 0,
        {
            message: "Kuantitas bagus atau reject harus lebih dari 0",
            path: ["kuantitas"],
        },
    );

export const productionAdditionalCostSchema = z
    .object({
        expense_category_uid: z.string().trim().min(1, "Pilih kategori pengeluaran"),
        nama_biaya: z.string().trim().max(150, "Catatan biaya maksimal 150 karakter").nullable().optional(),
        tipe_hitung: z.enum(["total", "per_unit"]).default("per_unit"),
        tarif: z.coerce
            .number()
            .finite("Tarif tidak valid")
            .min(0, "Tarif per barang jadi tidak boleh negatif")
            .nullable()
            .optional(),
        nominal: z.coerce
            .number()
            .finite("Nominal tidak valid")
            .min(0, "Nominal total tidak boleh negatif")
            .nullable()
            .optional(),
    })
    .superRefine((cost, ctx) => {
        if (cost.tipe_hitung === "per_unit") {
            if (cost.tarif === null || cost.tarif === undefined || Number.isNaN(Number(cost.tarif)) || Number(cost.tarif) < 0) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["tarif"],
                    message: "Tarif per barang jadi wajib diisi (>= 0)",
                });
            }
        } else if (cost.nominal === null || cost.nominal === undefined || Number.isNaN(Number(cost.nominal)) || Number(cost.nominal) < 0) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["nominal"],
                message: "Nominal total wajib diisi (>= 0)",
            });
        }
    });

export const productionCreateSchema = z
    .object({
        tanggal_mulai: z.string().min(1, "Tanggal produksi wajib diisi"),
        tanggal_selesai: z.string().nullable().optional(),
        tanggal: z.string().optional(),
        cash_account_uid: z.string().nullable().optional(),
        status: z.enum(["draft", "completed"]).default("draft"),
        metode_alokasi: z
            .enum(["sales_value", "flat_average", "actual_hybrid", "standard"])
            .default(PRODUCTION_DEFAULT_ALLOCATION_METHOD)
            .optional(),
        catatan: z.string().trim().max(1000, "Catatan maksimal 1000 karakter").nullable().optional(),
        materials: z.array(productionMaterialSchema).min(1, "Minimal 1 bahan baku harus dimasukkan"),
        additional_costs: z.array(productionAdditionalCostSchema).optional().default([]),
        outputs: z.array(productionOutputSchema).min(1, "Minimal 1 hasil barang jadi harus dimasukkan"),
    })
    .superRefine((data, ctx) => {
        if (
            data.tanggal_selesai &&
            data.tanggal_mulai &&
            data.tanggal_selesai.slice(0, 10) < data.tanggal_mulai.slice(0, 10)
        ) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["tanggal_selesai"],
                message: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai.",
            });
        }

        if (data.status !== "completed" || !data.additional_costs || data.additional_costs.length === 0) {
            return;
        }

        const totalQtyKotor = data.outputs.reduce(
            (sum, item) => sum + (Number(item.kuantitas) || 0) + (Number(item.reject_kuantitas) || 0),
            0,
        );

        const totalExpense = data.additional_costs.reduce((sum, cost) => {
            if (cost.tipe_hitung === "per_unit") {
                return sum + Math.round((Number(cost.tarif) || 0) * totalQtyKotor);
            }
            return sum + (Number(cost.nominal) || 0);
        }, 0);

        if (totalExpense > 0 && !data.cash_account_uid?.trim()) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["cash_account_uid"],
                message: "Pilih akun Kas / Bank untuk mencatat pengeluaran langsung batch.",
            });
        }
    });

export const productionFinalizeSchema = z.object({
    tanggal_selesai: z.string().nullable().optional(),
    cash_account_uid: z.string().nullable().optional(),
});

export type ProductionMaterialInput = z.infer<typeof productionMaterialSchema>;
export type ProductionAdditionalCostInput = z.infer<typeof productionAdditionalCostSchema>;
export type ProductionOutputInput = z.infer<typeof productionOutputSchema>;
export type ProductionCreateInput = z.infer<typeof productionCreateSchema>;
export type ProductionFinalizeSchemaInput = z.infer<typeof productionFinalizeSchema>;
