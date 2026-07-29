import { z } from "zod";

export const fixedExpenseInputSchema = z.object({
  description: z.string().trim().min(2, "Informe a descricao").max(150),
  amount: z.coerce.number().positive("Valor deve ser maior que zero"),
  month: z.string().regex(/^\d{4}-\d{2}$/, "Formato de mes invalido (YYYY-MM)"),
});
export type FixedExpenseInput = z.infer<typeof fixedExpenseInputSchema>;
