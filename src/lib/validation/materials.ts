import { z } from "zod";

export const materialKindEnum = z.enum(["FDM", "RESIN", "OTHER"]);
export const materialUnitEnum = z.enum(["GRAM", "ML", "UNIT"]);

/** Converte "" / null (comum em <input type="date">) em undefined antes de coagir para Date. */
const optionalDate = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.coerce.date().optional(),
);

export const materialInputSchema = z.object({
  kind: materialKindEnum,
  manufacturer: z.string().trim().min(1, "Informe o fabricante").max(120),
  colorSpec: z.string().trim().min(1, "Informe a cor/especificacao").max(150),
  unit: materialUnitEnum,
  totalQuantityPurchased: z.coerce
    .number()
    .positive("Quantidade comprada deve ser maior que zero"),
  purchasePrice: z.coerce.number().nonnegative("Valor pago invalido"),
  manufactureDate: optionalDate,
  expiryDate: optionalDate,
});

export type MaterialInput = z.infer<typeof materialInputSchema>;

export const materialUpdateSchema = materialInputSchema.partial();

export type MaterialUpdateInput = z.infer<typeof materialUpdateSchema>;

export const stockMovementTypeEnum = z.enum(["IN", "OUT", "ADJUSTMENT"]);
export const stockMovementReasonEnum = z.enum([
  "PURCHASE",
  "PRODUCTION_CONSUMPTION",
  "MANUAL_ADJUSTMENT",
  "ORDER_CANCEL_RETURN",
]);

/**
 * IN/OUT: `quantity` e sempre positiva, a direcao vem do `type`.
 * ADJUSTMENT: `quantity` e um delta assinado (pode corrigir estoque para cima ou para baixo).
 */
export const stockAdjustmentSchema = z
  .object({
    type: stockMovementTypeEnum,
    reason: stockMovementReasonEnum,
    quantity: z.coerce.number().refine((v) => v !== 0, "Quantidade nao pode ser zero"),
  })
  .refine((data) => data.type === "ADJUSTMENT" || data.quantity > 0, {
    message: "Quantidade deve ser maior que zero",
    path: ["quantity"],
  });

export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;
