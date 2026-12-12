/** Prefer English thousands groups. A leading zero keeps 0,500 a decimal. */
export function numericEntry(value: string) {
  const input = value.trim().replaceAll("−", "-").replace(/\s*[x×*]\s*10\s*\^\s*([+-]?\d+)$/i, "e$1");
  return /^[+-]?[1-9]\d{0,2}(,\d{3})+(\.\d+)?(?:e[+-]?\d+)?$/i.test(input)
    ? input.replaceAll(",", "") : input.replace(",", ".");
}

/** Accept only a complete decimal, with an optional exponent. Guard against a
 * non-zero entry underflowing to zero before it is checked or placed on a dial. */
export function readNumber(value: string) {
  const decimal = numericEntry(value);
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(decimal)) return null;
  const n = Number(decimal);
  if (!Number.isFinite(n) || (n === 0 && /[1-9]/.test(decimal.split(/[eE]/)[0]))) return null;
  return n;
}
