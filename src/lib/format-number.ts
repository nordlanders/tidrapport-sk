const formatters = new Map<number, Intl.NumberFormat>();

/** Formats a number for display using Swedish conventions (decimal comma, space as thousands separator). */
export function formatNumber(value: number, decimals = 2): string {
  let f = formatters.get(decimals);
  if (!f) {
    f = new Intl.NumberFormat("sv-SE", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    formatters.set(decimals, f);
  }
  return f.format(Number.isFinite(value) ? value : 0).replace(/\u2212/g, "-");
}
