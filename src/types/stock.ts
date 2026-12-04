export type Sector =
  | "Technology"
  | "Healthcare"
  | "Financials"
  | "Consumer"
  | "Energy"
  | "Industrials"
  | "Communication"
  | "Utilities"
  | "Real Estate"
  | "Materials";

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Stock {
  id: string;
  symbol: string;
  name: string;
  exchange: "NASDAQ" | "NYSE" | "NSE" | "BSE" | "LSE" | "TSE" | "XETRA";
  market: "india" | "global";
  country: "IN" | "US" | "GB" | "JP" | "DE";
  currency: "INR" | "USD" | "GBP" | "JPY" | "EUR";
  indices: string[];
  dataSource: "synthetic" | "provider";
  sector: Sector;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  marketCap: number;
  peRatio: number;
  eps: number;
  dividendYield: number;
  rsi: number;
  movingAverage: number;
  candles: Candle[];
}

export type StockField =
  | "symbol"
  | "name"
  | "exchange"
  | "market"
  | "country"
  | "currency"
  | "sector"
  | "marketCap"
  | "price"
  | "changePercent"
  | "volume"
  | "peRatio"
  | "eps"
  | "dividendYield"
  | "rsi"
  | "movingAverage";

export type FilterOperator = "contains" | "equals" | "gt" | "lt" | "between";

export interface FilterCondition {
  id: string;
  field: StockField;
  operator: FilterOperator;
  value: string | number;
  secondValue?: number;
  enabled: boolean;
}

export interface StockFilters {
  conjunction: "AND" | "OR";
  conditions: FilterCondition[];
}

export interface ScreenerPreset {
  id: string;
  name: string;
  filters: StockFilters;
}

export type MarketCategory = "india" | "global";
export type MarketUniverse =
  | "india"
  | "nse"
  | "bse"
  | "nifty50"
  | "nifty100"
  | "nifty500"
  | "sensex"
  | "global"
  | "nyse"
  | "nasdaq"
  | "sp500"
  | "dowjones"
  | "ftse"
  | "nikkei";

export interface MarketSelection {
  category: MarketCategory;
  universe: MarketUniverse;
  exchange: string;
  country: string;
}

export interface CustomerProfile {
  fullName: string;
  phone: string;
  country: string;
  preferredMarket: MarketCategory;
  preferredCurrency: Stock["currency"];
}

export interface CustomerPreferences {
  filters: StockFilters;
  chartSettings: ChartSettings;
  marketSelection: MarketSelection;
  dashboard: { activeView: string };
}

export interface CustomerData {
  profile: CustomerProfile;
  preferences: CustomerPreferences;
  watchlists: Array<{ id: string; name: string; market: MarketCategory; symbols: string[] }>;
  activeWatchlistId: string;
  favorites: string[];
  presets: ScreenerPreset[];
  recentStockSymbols: string[];
}

export type ChartRange = "1M" | "3M" | "MAX";
export type ChartInterval = "1D" | "1W" | "1M";
export type ChartIndicator = "SMA" | "EMA" | "BB" | "VWAP" | "RSI" | "MACD";

export interface ChartSettings {
  range: ChartRange;
  interval: ChartInterval;
  indicators: ChartIndicator[];
  showPanels: boolean;
}

export interface OhlcPoint {
  time: number;
  value: number;
}

export interface BandPoint {
  time: number;
  upper: number;
  middle: number;
  lower: number;
}
