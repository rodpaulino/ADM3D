import { z } from "zod";

export const companySettingsSchema = z.object({
  kwhPrice: z.coerce.number().nonnegative("Valor invalido"),
  makerHourlyRate: z.coerce.number().nonnegative("Valor invalido"),
  defaultProfitMarginPct: z.coerce.number().min(0).max(1000, "Valor invalido"),
  defaultTaxPct: z.coerce.number().min(0).max(1000, "Valor invalido"),
});
export type CompanySettingsInput = z.infer<typeof companySettingsSchema>;
