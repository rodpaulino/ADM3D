import { z } from "zod";
import { optionalEmail, optionalString } from "@/lib/validation/shared";

export const customerInputSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do cliente").max(150),
  document: optionalString(30),
  email: optionalEmail(),
  phone: optionalString(20),
  addressStreet: optionalString(150),
  addressNumber: optionalString(20),
  addressComplement: optionalString(100),
  addressNeighborhood: optionalString(100),
  addressCity: optionalString(100),
  addressState: optionalString(2),
  addressZipCode: optionalString(15),
});
export type CustomerInput = z.infer<typeof customerInputSchema>;

export const customerUpdateSchema = customerInputSchema.partial();
export type CustomerUpdateInput = z.infer<typeof customerUpdateSchema>;
