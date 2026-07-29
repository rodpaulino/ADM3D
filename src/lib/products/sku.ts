/** Sugestao de prefixo (3 letras maiusculas) a partir do nome da categoria. O usuario pode
 * ajustar antes de salvar — evita colisao silenciosa entre categorias parecidas (ex:
 * "Decoracao" e "Decorativos" gerariam o mesmo "DEC"). */
export function suggestCategoryPrefix(name: string): string {
  const lettersOnly = name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "") // remove acentos apos normalizar (NFD separa base + acento)
    .replace(/[^a-zA-Z]/g, "")
    .toUpperCase();

  return lettersOnly.slice(0, 3).padEnd(3, "X");
}

export function formatSku(codePrefix: string, sequence: number): string {
  return `${codePrefix}-${String(sequence).padStart(3, "0")}`;
}
