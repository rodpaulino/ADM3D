export function formatBRL(value: number | string): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    Number(value),
  );
}

export function formatNumber(value: number | string, fractionDigits = 3): string {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: fractionDigits }).format(
    Number(value),
  );
}

const UNIT_LABELS: Record<string, string> = {
  GRAM: "g",
  ML: "ml",
  UNIT: "un",
};

export function formatUnit(unit: string): string {
  return UNIT_LABELS[unit] ?? unit;
}

const MATERIAL_KIND_LABELS: Record<string, string> = {
  FDM: "FDM (Filamento)",
  RESIN: "Resina",
  OTHER: "Outros",
};

export function formatMaterialKind(kind: string): string {
  return MATERIAL_KIND_LABELS[kind] ?? kind;
}

const ORDER_STATUS_LABELS: Record<string, string> = {
  QUOTE: "Orcamento",
  APPROVED: "Aprovado",
  PRINT_QUEUE: "Em fila de impressao",
  POST_PROCESSING: "Em pos-processamento",
  READY: "Pronto/embalado",
  SHIPPED: "Enviado",
  CANCELLED: "Cancelado",
};

export function formatOrderStatus(status: string): string {
  return ORDER_STATUS_LABELS[status] ?? status;
}
