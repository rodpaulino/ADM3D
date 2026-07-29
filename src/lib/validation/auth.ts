import { z } from "zod";
import { isValidCNPJ, isValidCPF } from "@/lib/validation/document";

/** Campo de texto opcional que trata "" (comum em forms HTML) como ausente. */
function optionalString(max: number) {
  return z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().trim().max(max).optional(),
  );
}

export const registerSchema = z
  .object({
    company: z.object({
      tradeName: z.string().trim().min(2, "Informe o nome fantasia").max(150),
      legalName: z.string().trim().min(2, "Informe a razao social").max(150),
      documentType: z.enum(["CPF", "CNPJ"]),
      documentNumber: z
        .string()
        .trim()
        .transform((value) => value.replace(/\D/g, "")),
      email: z.string().trim().toLowerCase().email("E-mail da empresa invalido").max(150),
      phone: z.string().trim().min(8, "Telefone invalido").max(20),
      addressStreet: optionalString(150),
      addressNumber: optionalString(20),
      addressComplement: optionalString(100),
      addressNeighborhood: optionalString(100),
      addressCity: optionalString(100),
      addressState: optionalString(2),
      addressZipCode: optionalString(15),
    }),
    admin: z.object({
      name: z.string().trim().min(2, "Informe seu nome").max(150),
      email: z.string().trim().toLowerCase().email("E-mail invalido").max(150),
      password: z
        .string()
        .min(8, "A senha deve ter pelo menos 8 caracteres")
        .max(72, "Senha muito longa"),
    }),
  })
  .refine(
    (data) =>
      data.company.documentType === "CPF"
        ? isValidCPF(data.company.documentNumber)
        : isValidCNPJ(data.company.documentNumber),
    {
      message: "Documento invalido para o tipo informado",
      path: ["company", "documentNumber"],
    },
  );

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("E-mail invalido"),
  password: z.string().min(1, "Informe a senha"),
});

export type LoginInput = z.infer<typeof loginSchema>;
