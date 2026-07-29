import { z } from "zod";
import { optionalString } from "@/lib/validation/shared";

export const orderItemInputSchema = z.object({
  productId: z.string().uuid("Produto invalido"),
  quantity: z.coerce.number().int("Use um numero inteiro").positive("Quantidade invalida"),
  unitPrice: z.coerce.number().nonnegative("Preco invalido"),
});
export type OrderItemInput = z.infer<typeof orderItemInputSchema>;

export const orderCreateSchema = z.object({
  customerId: z.string().uuid("Selecione um cliente"),
  notes: optionalString(1000),
  items: z.array(orderItemInputSchema).min(1, "Adicione pelo menos um item"),
});
export type OrderCreateInput = z.infer<typeof orderCreateSchema>;

export const orderStatusValues = [
  "QUOTE",
  "APPROVED",
  "PRINT_QUEUE",
  "POST_PROCESSING",
  "READY",
  "SHIPPED",
  "CANCELLED",
] as const;

export const orderStatusUpdateSchema = z.object({
  status: z.enum(orderStatusValues),
});
export type OrderStatusUpdateInput = z.infer<typeof orderStatusUpdateSchema>;
