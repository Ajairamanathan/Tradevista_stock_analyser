import type { FilterCondition, Stock, StockField, StockFilters } from "@/types/stock";

function matches(stock: Stock, condition: FilterCondition): boolean {
  const raw = stock[condition.field as StockField];
  if (condition.field === "symbol" || condition.field === "name" || condition.field === "exchange" || condition.field === "sector") {
    const value = String(condition.value).trim().toLowerCase();
    const candidate = String(raw).toLowerCase();
    if (!value) return true;
    return condition.operator === "equals" ? candidate === value : candidate.includes(value);
  }
  const numeric = Number(raw);
  const value = Number(condition.value);
  if (!Number.isFinite(numeric) || !Number.isFinite(value)) return false;
  switch (condition.operator) {
    case "gt": return numeric > value;
    case "lt": return numeric < value;
    case "equals": return numeric === value;
    case "between": return numeric >= value && numeric <= Number(condition.secondValue);
    case "contains": return String(numeric).includes(String(condition.value));
  }
}

export function filterStocks(stocks: readonly Stock[], filters: StockFilters): Stock[] {
  const active = filters.conditions.filter((condition) => condition.enabled);
  if (active.length === 0) return stocks.slice();
  return stocks.filter((stock) =>
    filters.conjunction === "AND"
      ? active.every((condition) => matches(stock, condition))
      : active.some((condition) => matches(stock, condition)),
  );
}

export function applyStockSearch(stocks: readonly Stock[], query: string): Stock[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return stocks.slice();
  return stocks.filter((stock) =>
    stock.symbol.toLowerCase().includes(normalized) ||
    stock.name.toLowerCase().includes(normalized) ||
    stock.sector.toLowerCase().includes(normalized) ||
    stock.exchange.toLowerCase().includes(normalized),
  );
}
