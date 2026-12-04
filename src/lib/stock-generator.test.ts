import { describe, expect, it } from "vitest";
import { generateStocks } from "@/lib/stock-generator";

describe("generateStocks", () => {
  it("generates at least 5,000 deterministic synthetic records by default", () => {
    const stocks = generateStocks();
    expect(stocks).toHaveLength(6000);
    expect(stocks.slice(0, 3).map((stock) => stock.symbol)).toEqual(["AAPL", "MSFT", "NVDA"]);
    expect(generateStocks(3, 10)).toEqual(generateStocks(3, 10));
    expect(stocks.every((stock) => stock.candles.length === 90)).toBe(true);
  });

  it("rejects invalid counts", () => {
    expect(() => generateStocks(-1)).toThrow(RangeError);
    expect(() => generateStocks(1.5)).toThrow(RangeError);
  });
});
