export function formatMarketCap(value: number, currency: "INR" | "USD" | "GBP" | "JPY" | "EUR" = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}
