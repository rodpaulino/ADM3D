import { describe, expect, it } from "vitest";
import { isValidCNPJ, isValidCPF } from "./document";

describe("isValidCPF", () => {
  it("accepts known-valid CPFs, formatted or not", () => {
    expect(isValidCPF("529.982.247-25")).toBe(true);
    expect(isValidCPF("52998224725")).toBe(true);
    expect(isValidCPF("111.444.777-35")).toBe(true);
  });

  it("rejects an invalid check digit", () => {
    expect(isValidCPF("123.456.789-00")).toBe(false);
  });

  it("rejects all-same-digit numbers (common fake CPF pattern)", () => {
    expect(isValidCPF("111.111.111-11")).toBe(false);
    expect(isValidCPF("000.000.000-00")).toBe(false);
  });

  it("rejects wrong length", () => {
    expect(isValidCPF("123")).toBe(false);
  });
});

describe("isValidCNPJ", () => {
  it("accepts a known-valid CNPJ, formatted or not", () => {
    expect(isValidCNPJ("11.222.333/0001-81")).toBe(true);
    expect(isValidCNPJ("11222333000181")).toBe(true);
  });

  it("rejects an invalid check digit", () => {
    expect(isValidCNPJ("11.222.333/0001-00")).toBe(false);
  });

  it("rejects all-same-digit numbers", () => {
    expect(isValidCNPJ("11.111.111/1111-11")).toBe(false);
  });

  it("rejects wrong length", () => {
    expect(isValidCNPJ("123")).toBe(false);
  });
});
