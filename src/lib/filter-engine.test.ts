import { describe, expect, it } from "vitest";
import { filterStocks, applyStockSearch } from "@/lib/filter-engine";
import { generateStocks } from "@/lib/stock-generator";
import type { StockFilters } from "@/types/stock";

const stocks = generateStocks(40, 100);

describe("filterStocks", () => {
  it("combines enabled conditions using AND", () => {
    const filters: StockFilters = {
      conjunction: "AND",
      conditions: [
        { id: "1", field: "price", operator: "gt", value: 100, enabled: true },
        { id: "2", field: "sector", operator: "equals", value: "Technology", enabled: true },
      ],
    };
    const result = filterStocks(stocks, filters);
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((stock) => stock.price > 100 && stock.sector === "Technology")).toBe(true);
  });

  it("combines conditions using OR and ignores disabled conditions", () => {
    const filters: StockFilters = {
      conjunction: "OR",
      conditions: [
        { id: "1", field: "symbol", operator: "contains", value: "AAPL", enabled: true },
        { id: "2", field: "price", operator: "gt", value: Number.MAX_VALUE, enabled: true },
        { id: "3", field: "sector", operator: "equals", value: "Healthcare", enabled: false },
      ],
    };
    expect(filterStocks(stocks, filters).map((stock) => stock.symbol)).toContain("AAPL");
    expect(filterStocks(stocks, { ...filters, conditions: [filters.conditions[2]] })).toHaveLength(40);
  });

  it("supports between ranges and case-insensitive text matching", () => {
    const result = filterStocks(stocks, {
      conjunction: "AND",
      conditions: [
        { id: "1", field: "peRatio", operator: "between", value: 10, secondValue: 25, enabled: true },
        { id: "2", field: "name", operator: "contains", value: "corporation", enabled: true },
      ],
    });
    expect(result.every((stock) => stock.peRatio >= 10 && stock.peRatio <= 25 && stock.name.toLowerCase().includes("corporation"))).toBe(true);
  });

  it("searches symbols and company names", () => {
    expect(applyStockSearch(stocks, "aapl").map((stock) => stock.symbol)).toContain("AAPL");
    expect(applyStockSearch(stocks, "").length).toBe(stocks.length);
  });
});
