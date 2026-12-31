import { z } from "zod";

export const prescriptionFormSchema = z.object({
    doctor_name: z.string().trim().max(100).optional().nullable(),
    doctor_sip: z.string().trim().max(100).optional().nullable(),
    patient_name: z.string().trim().max(100).optional().nullable(),
    patient_age: z.preprocess(
        (val) => (val === "" || val === null || val === undefined ? null : val),
        z.coerce
            .number()
            .finite("Usia tidak valid")
            .int("Usia harus berupa bilangan bulat")
            .min(0, "Usia tidak boleh negatif")
            .max(150, "Usia tidak valid")
            .nullable()
            .optional()
    ),
    patient_address: z.string().trim().max(255).optional().nullable(),
    prescription_date: z.string().trim().optional().nullable(),
    notes: z.string().trim().max(500).optional().nullable(),
});

export type PrescriptionFormValues = z.infer<typeof prescriptionFormSchema>;
