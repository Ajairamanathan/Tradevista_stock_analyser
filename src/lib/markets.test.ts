import { describe, expect, it } from "vitest";
import { filterMarketStocks, selectionForUniverse } from "@/lib/markets";
import { initialStocks } from "@/lib/stock-generator";

describe("market selection", () => {
  it("scopes Indian exchanges and indexes without including global stocks", () => {
    const nifty50 = filterMarketStocks(initialStocks, selectionForUniverse("nifty50"));
    expect(nifty50.length).toBeGreaterThan(0);
    expect(nifty50.every((stock) => stock.market === "india" && stock.indices.includes("nifty50"))).toBe(true);

    const nse = filterMarketStocks(initialStocks, selectionForUniverse("nse"));
    expect(nse.length).toBeGreaterThan(0);
    expect(nse.every((stock) => stock.market === "india" && stock.exchange === "NSE")).toBe(true);
  });

  it("applies country selection within a global market universe", () => {
    const selection = { ...selectionForUniverse("global"), country: "GB" };
    const stocks = filterMarketStocks(initialStocks, selection);
    expect(stocks.length).toBeGreaterThan(0);
    expect(stocks.every((stock) => stock.market === "global" && stock.country === "GB")).toBe(true);
  });
});
