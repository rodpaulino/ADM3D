import { orderStatusValues } from "@/lib/validation/orders";

export type OrderStatusValue = (typeof orderStatusValues)[number];

/**
 * Fluxo de status (Secao 5 dos requisitos): Orcamento -> Aprovado -> Em Fila de Impressao ->
 * Em Pos-Processamento -> Pronto/Embalado -> Enviado, com Cancelado alcancavel de qualquer
 * estado nao-terminal. A baixa de estoque acontece exatamente na transicao QUOTE -> APPROVED
 * (ver src/lib/orders/apply-status-change.ts); as demais transicoes so mudam o status.
 */
const ALLOWED_TRANSITIONS: Record<OrderStatusValue, OrderStatusValue[]> = {
  QUOTE: ["APPROVED", "CANCELLED"],
  APPROVED: ["PRINT_QUEUE", "CANCELLED"],
  PRINT_QUEUE: ["POST_PROCESSING", "CANCELLED"],
  POST_PROCESSING: ["READY", "CANCELLED"],
  READY: ["SHIPPED", "CANCELLED"],
  SHIPPED: [],
  CANCELLED: [],
};

export function isTransitionAllowed(from: OrderStatusValue, to: OrderStatusValue): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function nextStatusOptions(from: OrderStatusValue): OrderStatusValue[] {
  return ALLOWED_TRANSITIONS[from];
}
