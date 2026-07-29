import { z } from "zod";

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da categoria").max(80),
  codePrefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{3}$/, "Use exatamente 3 letras/numeros"),
});
export type CategoryInput = z.infer<typeof categoryInputSchema>;

export const categoryUpdateSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da categoria").max(80),
});
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;

export const bomItemInputSchema = z.object({
  materialId: z.string().uuid("Insumo invalido"),
  quantityUsed: z.coerce.number().positive("Quantidade deve ser maior que zero"),
});
export type BomItemInput = z.infer<typeof bomItemInputSchema>;

export const bomInputSchema = z.array(bomItemInputSchema).max(50);

const optionalDescription = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().trim().max(2000).optional(),
);

// SEM .default() de proposito: este schema tambem vira productUpdateSchema.partial() abaixo,
// e um default() sobrevive ao .partial() (o Zod ainda preenche o valor mesmo com a chave
// ausente do payload) — um PATCH parcial (ex: so salvando precificacao) acabaria resetando
// postProcessingTimeMinutes/trackFinishedStock/finishedStockQuantity para 0/false em silencio.
// O form de criacao sempre envia esses campos explicitamente, entao nao precisam de default aqui.
export const productInputSchema = z.object({
  categoryId: z.string().uuid("Selecione uma categoria"),
  name: z.string().trim().min(2, "Informe o nome do produto").max(150),
  description: optionalDescription,
  printTimeMinutes: z.coerce
    .number()
    .int("Use minutos inteiros")
    .positive("Informe o tempo de impressao"),
  postProcessingTimeMinutes: z.coerce
    .number()
    .int("Use minutos inteiros")
    .nonnegative("Valor invalido"),
  trackFinishedStock: z.boolean(),
  finishedStockQuantity: z.coerce.number().nonnegative("Valor invalido"),
});
export type ProductInput = z.infer<typeof productInputSchema>;

/**
 * Combinado com `.partial()` (ver productUpdateSchema): chave ausente do payload -> campo
 * ausente do resultado (nao mexe, `ZodOptional` nem chega a rodar o preprocess abaixo); chave
 * presente com "" ou null -> vira `null` (limpa o override, volta a usar o padrao da
 * empresa); chave presente com numero -> vira o override. Testado em products.test.ts.
 */
function nullableOverrideNumber<T extends z.ZodTypeAny>(schema: T) {
  return z.preprocess(
    (value) => (value === "" || value === undefined ? null : value),
    schema.nullable(),
  );
}

/** Campos de precificacao (Fase 5): editados a parte, na tela do produto. */
export const productPricingUpdateSchema = z.object({
  defaultPrinterId: z.preprocess(
    (value) => (value === "" || value === undefined ? null : value),
    z.string().uuid().nullable(),
  ),
  profitMarginPct: nullableOverrideNumber(z.coerce.number().min(0).max(1000)),
  taxPct: nullableOverrideNumber(z.coerce.number().min(0).max(1000)),
  listPrice: nullableOverrideNumber(z.coerce.number().nonnegative()),
});
export type ProductPricingUpdateInput = z.infer<typeof productPricingUpdateSchema>;

export const productUpdateSchema = productInputSchema
  .partial()
  .extend(productPricingUpdateSchema.partial().shape);
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;

export const photoUrlsInputSchema = z.array(z.string().trim().url("URL de foto invalida")).max(10);

/** Payload do POST /api/products: dados do produto + BOM + fotos iniciais num unico passo. */
export const productCreateSchema = productInputSchema.extend({
  bomItems: bomInputSchema.default([]),
  photoUrls: photoUrlsInputSchema.default([]),
});
export type ProductCreateInput = z.infer<typeof productCreateSchema>;
