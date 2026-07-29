import { z } from "zod";

/** "" (comum em forms HTML) vira undefined em vez de falhar validacao de string opcional. */
export function optionalString(max: number) {
  return z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    z.string().trim().max(max).optional(),
  );
}

export function optionalEmail() {
  return z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    z.string().trim().toLowerCase().email("E-mail invalido").max(150).optional(),
  );
}
