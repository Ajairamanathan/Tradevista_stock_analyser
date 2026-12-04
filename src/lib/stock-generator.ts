import type { Candle, Sector, Stock } from "@/types/stock";

const sectors: Sector[] = [
  "Technology",
  "Healthcare",
  "Financials",
  "Consumer",
  "Energy",
  "Industrials",
  "Communication",
  "Utilities",
  "Real Estate",
  "Materials",
];

const companies = [
  ["AAPL", "Apple Inc.", "Technology"],
  ["MSFT", "Microsoft Corporation", "Technology"],
  ["NVDA", "NVIDIA Corporation", "Technology"],
  ["AMZN", "Amazon.com, Inc.", "Consumer"],
  ["GOOGL", "Alphabet Inc.", "Communication"],
  ["META", "Meta Platforms, Inc.", "Communication"],
  ["BRK.B", "Berkshire Hathaway Inc.", "Financials"],
  ["LLY", "Eli Lilly and Company", "Healthcare"],
  ["AVGO", "Broadcom Inc.", "Technology"],
  ["JPM", "JPMorgan Chase & Co.", "Financials"],
  ["V", "Visa Inc.", "Financials"],
  ["XOM", "Exxon Mobil Corporation", "Energy"],
  ["TSLA", "Tesla, Inc.", "Consumer"],
  ["UNH", "UnitedHealth Group Incorporated", "Healthcare"],
  ["WMT", "Walmart Inc.", "Consumer"],
  ["MA", "Mastercard Incorporated", "Financials"],
  ["COST", "Costco Wholesale Corporation", "Consumer"],
  ["HD", "The Home Depot, Inc.", "Industrials"],
  ["PG", "The Procter & Gamble Company", "Consumer"],
  ["JNJ", "Johnson & Johnson", "Healthcare"],
] as const;

const indianCompanies = [
  ["RELIANCE", "Reliance Industries Limited", "Energy"],
  ["TCS", "Tata Consultancy Services Limited", "Technology"],
  ["INFY", "Infosys Limited", "Technology"],
  ["HDFCBANK", "HDFC Bank Limited", "Financials"],
  ["ICICIBANK", "ICICI Bank Limited", "Financials"],
  ["SBIN", "State Bank of India", "Financials"],
  ["ITC", "ITC Limited", "Consumer"],
] as const;

const prefixes = ["NEX", "AXI", "VOR", "ZEN", "QNT", "OMN", "ARC", "BLU", "SOL", "TRI"];
const indianPrefixes = ["IND", "BHA", "TAT", "MAH", "KOT", "ADN", "GOD", "LNT"];
const firstNames = ["Northstar", "Crescent", "Summit", "Meridian", "Vertex", "Evergreen", "Atlas", "Pioneer", "Apex", "Sterling"];
const secondNames = ["Holdings", "Industries", "Systems", "Group", "Partners", "Dynamics", "Solutions", "Networks", "Resources", "Capital"];
const indianCompanyNames = ["Aranya", "Bharat", "Dakshin", "Eastern", "Ganga", "Horizon", "Indus", "Jupiter", "Kaveri", "Lakshmi"];
const SYNTHETIC_END_DAY = Math.floor(Date.UTC(2026, 11, 4) / 86_400_000);

function randomFactory(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function makeCandles(random: () => number, price: number, days: number): Candle[] {
  const candles: Candle[] = [];
  let close = price * (0.78 + random() * 0.3);
  const start = SYNTHETIC_END_DAY - days;
  for (let index = 0; index < days; index += 1) {
    const open = close;
    const dailyMove = (random() - 0.49) * 0.045;
    close = Math.max(2, open * (1 + dailyMove));
    const spread = open * (0.003 + random() * 0.015);
    candles.push({
      time: (start + index) * 86_400,
      open: Number(open.toFixed(2)),
      high: Number((Math.max(open, close) + spread).toFixed(2)),
      low: Number((Math.min(open, close) - spread).toFixed(2)),
      close: Number(close.toFixed(2)),
      volume: Math.round(100_000 + random() * 12_000_000),
    });
  }
  const last = candles[candles.length - 1];
  if (last) {
    const scale = price / last.close;
    candles.forEach((candle) => {
      candle.open = Number((candle.open * scale).toFixed(2));
      candle.high = Number((candle.high * scale).toFixed(2));
      candle.low = Number((candle.low * scale).toFixed(2));
      candle.close = Number((candle.close * scale).toFixed(2));
    });
  }
  return candles;
}

export function generateStocks(count = 6000, seed = 20251204): Stock[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError("Stock count must be a non-negative integer.");
  }

  const random = randomFactory(seed);
  return Array.from({ length: count }, (_, index) => {
    const isKnownIndian = index >= companies.length && index < companies.length + indianCompanies.length;
    const market = isKnownIndian || (index >= companies.length + indianCompanies.length && index % 4 === 0)
      ? "india"
      : "global";
    const indianIndex = index - companies.length;
    const knownGlobal = index < companies.length ? companies[index] : undefined;
    const knownIndian = isKnownIndian ? indianCompanies[indianIndex] : undefined;
    const country = market === "india"
      ? "IN"
      : index % 29 === 0 ? "GB" : index % 31 === 0 ? "JP" : index % 37 === 0 ? "DE" : "US";
    const currency = country === "IN" ? "INR" : country === "GB" ? "GBP" : country === "JP" ? "JPY" : country === "DE" ? "EUR" : "USD";
    const symbol = knownGlobal?.[0] ?? knownIndian?.[0] ?? (
      market === "india"
        ? `${indianPrefixes[Math.floor(random() * indianPrefixes.length)]}${String(index).padStart(4, "0")}`
        : `${prefixes[Math.floor(random() * prefixes.length)]}${String(index).padStart(4, "0")}`
    );
    const sector = (knownGlobal?.[2] ?? knownIndian?.[2] ?? sectors[Math.floor(random() * sectors.length)]) as Sector;
    const name = knownGlobal?.[1] ?? knownIndian?.[1] ?? (
      market === "india"
        ? `${indianCompanyNames[Math.floor(random() * indianCompanyNames.length)]} Industries ${index + 1}`
        : `${firstNames[Math.floor(random() * firstNames.length)]} ${secondNames[Math.floor(random() * secondNames.length)]} ${index + 1}`
    );
    const exchange = market === "india"
      ? random() > 0.18 ? "NSE" : "BSE"
      : country === "GB" ? "LSE" : country === "JP" ? "TSE" : country === "DE" ? "XETRA" : random() > 0.57 ? "NASDAQ" : "NYSE";
    const price = Number((market === "india" ? 80 + random() * 3_900 : 8 + random() * 720).toFixed(2));
    const changePercent = Number(((random() - 0.49) * 9).toFixed(2));
    const marketCap = Math.round((0.2 + random() ** 3 * 3_500) * 1_000_000_000);
    const indices = market === "india"
      ? [
          "nifty500",
          ...(index % 2 === 0 ? ["nifty100"] : []),
          ...(index % 4 === 0 ? ["nifty50"] : []),
          ...(knownIndian || index % 8 === 0 ? ["sensex"] : []),
        ]
      : [
          ...(country === "US" && index % 5 !== 0 ? ["sp500"] : []),
          ...(country === "US" && index % 100 === 0 ? ["dowjones"] : []),
          ...(country === "GB" ? ["ftse"] : []),
          ...(country === "JP" ? ["nikkei"] : []),
        ];
    return {
      id: `${symbol}-${index}`,
      symbol,
      name,
      exchange,
      market,
      country,
      currency,
      indices,
      dataSource: "synthetic",
      sector,
      price,
      change: Number((price * changePercent / 100).toFixed(2)),
      changePercent,
      volume: Math.round(80_000 + random() * 45_000_000),
      marketCap,
      peRatio: Number((6 + random() * 58).toFixed(1)),
      eps: Number((-3 + random() * 36).toFixed(2)),
      dividendYield: Number((random() * 5.2).toFixed(2)),
      rsi: Number((18 + random() * 65).toFixed(1)),
      movingAverage: Number((price * (0.88 + random() * 0.24)).toFixed(2)),
      candles: makeCandles(random, price, 90),
    };
  });
}

export const initialStocks = generateStocks();
