import type { Stock } from "@/types/stock";

export interface PriceTick {
  id: string;
  delta: number;
}

export function parsePriceMessage(raw: string, stocks: readonly Stock[]): PriceTick[] {
  const payload: unknown = JSON.parse(raw);
  if (!Array.isArray(payload)) throw new TypeError("Market socket payload must be an array.");
  const symbols = new Map(stocks.map((stock) => [stock.symbol, stock]));
  return payload.map((item: unknown) => {
    if (!item || typeof item !== "object") throw new TypeError("Market socket tick must be an object.");
    const tick = item as { symbol?: unknown; price?: unknown };
    if (typeof tick.symbol !== "string") throw new TypeError("Market socket tick is missing a symbol.");
    const stock = symbols.get(tick.symbol);
    if (!stock) throw new RangeError(`Market socket sent an unsubscribed symbol: ${tick.symbol}.`);
    const price = Number(tick.price);
    if (!Number.isFinite(price) || price <= 0) throw new RangeError(`Market socket sent an invalid price for ${tick.symbol}.`);
    return { id: stock.id, delta: price - stock.price };
  });
}
