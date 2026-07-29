import { z } from "zod";

export const printerTypeEnum = z.enum(["FDM", "RESIN"]);

/** Converte "" (input HTML vazio) em undefined antes de coagir o numero. */
function optionalNumber<T extends z.ZodTypeAny>(schema: T) {
  return z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : value),
    schema.optional(),
  );
}

export const printerInputSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome da impressora").max(120),
  type: printerTypeEnum,
  powerKw: z.coerce.number().positive("Potencia deve ser maior que zero"),
  acquisitionCost: optionalNumber(z.coerce.number().nonnegative("Valor invalido")),
  estimatedLifetimeHours: optionalNumber(
    z.coerce.number().int("Use um numero inteiro de horas").positive("Valor invalido"),
  ),
  maintenanceCostPerHour: z.coerce.number().nonnegative("Valor invalido").default(0),
  isActive: z.boolean().default(true),
});
export type PrinterInput = z.infer<typeof printerInputSchema>;

export const printerUpdateSchema = printerInputSchema.partial();
export type PrinterUpdateInput = z.infer<typeof printerUpdateSchema>;
