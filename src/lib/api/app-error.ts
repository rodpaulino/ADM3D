/** Erro de dominio/negocio (nao autenticacao) com status HTTP explicito — 404, 409, 422 etc. */
export class AppError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "AppError";
    this.status = status;
  }
}
