import type { MarketSelection, MarketUniverse, Stock } from "@/types/stock";

export const MARKET_UNIVERSES: Array<{
  value: MarketUniverse;
  label: string;
  category: "india" | "global";
  index?: string;
  exchange?: string;
}> = [
  { value: "india", label: "All Indian stocks", category: "india" },
  { value: "nse", label: "NSE", category: "india", exchange: "NSE" },
  { value: "bse", label: "BSE", category: "india", exchange: "BSE" },
  { value: "nifty50", label: "NIFTY 50", category: "india", index: "nifty50" },
  { value: "nifty100", label: "NIFTY 100", category: "india", index: "nifty100" },
  { value: "nifty500", label: "NIFTY 500", category: "india", index: "nifty500" },
  { value: "sensex", label: "SENSEX", category: "india", index: "sensex" },
  { value: "global", label: "All global stocks", category: "global" },
  { value: "nyse", label: "NYSE", category: "global", exchange: "NYSE" },
  { value: "nasdaq", label: "NASDAQ", category: "global", exchange: "NASDAQ" },
  { value: "sp500", label: "S&P 500", category: "global", index: "sp500" },
  { value: "dowjones", label: "Dow Jones", category: "global", index: "dowjones" },
  { value: "ftse", label: "FTSE", category: "global", index: "ftse" },
  { value: "nikkei", label: "Nikkei", category: "global", index: "nikkei" },
];

export const DEFAULT_MARKET_SELECTION: MarketSelection = {
  category: "global",
  universe: "global",
  exchange: "ALL",
  country: "ALL",
};

export function marketTitle(universe: MarketUniverse): string {
  return MARKET_UNIVERSES.find((item) => item.value === universe)?.label ?? "Global";
}

export function selectionForUniverse(universe: MarketUniverse): MarketSelection {
  const definition = MARKET_UNIVERSES.find((item) => item.value === universe) ?? MARKET_UNIVERSES[7];
  return {
    category: definition.category,
    universe,
    exchange: definition.exchange ?? "ALL",
    country: definition.category === "india"
      ? "IN"
      : definition.value === "ftse" ? "GB" : definition.value === "nikkei" ? "JP" : "ALL",
  };
}

export function filterMarketStocks(stocks: readonly Stock[], selection: MarketSelection): Stock[] {
  const universe = MARKET_UNIVERSES.find((item) => item.value === selection.universe);
  return stocks.filter((stock) =>
    stock.market === selection.category &&
    (!universe?.exchange || stock.exchange === universe.exchange) &&
    (!universe?.index || stock.indices.includes(universe.index)) &&
    (selection.exchange === "ALL" || stock.exchange === selection.exchange) &&
    (selection.country === "ALL" || stock.country === selection.country),
  );
}

export function formatStockPrice(value: number, currency: Stock["currency"]): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "JPY" ? 0 : 2,
  }).format(value);
}
