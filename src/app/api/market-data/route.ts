import { NextResponse, type NextRequest } from "next/server";
import type { Stock } from "@/types/stock";
import { MARKET_UNIVERSES } from "@/lib/markets";

function isProviderStock(value: unknown): value is Stock {
  if (!value || typeof value !== "object") return false;
  const stock = value as Partial<Stock>;
  const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
  const sectors = ["Technology", "Healthcare", "Financials", "Consumer", "Energy", "Industrials", "Communication", "Utilities", "Real Estate", "Materials"];
  const validCandles = Array.isArray(stock.candles) && stock.candles.length <= 10_000 && stock.candles.every((candle) =>
    Boolean(candle && Number.isInteger(candle.time) &&
      isFiniteNumber(candle.open) && candle.open > 0 &&
      isFiniteNumber(candle.high) && candle.high >= candle.open &&
      isFiniteNumber(candle.low) && candle.low > 0 && candle.low <= candle.open &&
      isFiniteNumber(candle.close) && candle.close > 0 && candle.high >= candle.close && candle.low <= candle.close &&
      isFiniteNumber(candle.volume) && candle.volume >= 0),
  );
  return typeof stock.id === "string" && stock.id.length <= 200 &&
    typeof stock.symbol === "string" &&
    stock.symbol.length <= 32 &&
    typeof stock.name === "string" &&
    stock.name.length <= 200 &&
    isFiniteNumber(stock.price) && stock.price > 0 &&
    isFiniteNumber(stock.change) &&
    isFiniteNumber(stock.changePercent) &&
    isFiniteNumber(stock.volume) && stock.volume >= 0 &&
    isFiniteNumber(stock.marketCap) && stock.marketCap >= 0 &&
    isFiniteNumber(stock.peRatio) &&
    isFiniteNumber(stock.eps) &&
    isFiniteNumber(stock.dividendYield) &&
    isFiniteNumber(stock.rsi) && stock.rsi >= 0 && stock.rsi <= 100 &&
    isFiniteNumber(stock.movingAverage) && stock.movingAverage > 0 &&
    validCandles &&
    Array.isArray(stock.indices) && stock.indices.length <= 100 && stock.indices.every((index) => typeof index === "string" && index.length <= 50) &&
    sectors.includes(String(stock.sector)) &&
    ["INR", "USD", "GBP", "JPY", "EUR"].includes(String(stock.currency)) &&
    ["india", "global"].includes(String(stock.market)) &&
    ["IN", "US", "GB", "JP", "DE"].includes(String(stock.country)) &&
    ["NSE", "BSE", "NYSE", "NASDAQ", "LSE", "TSE", "XETRA"].includes(String(stock.exchange));
}

export async function GET(request: NextRequest) {
  const universe = request.nextUrl.searchParams.get("universe") ?? "global";
  const definition = MARKET_UNIVERSES.find((item) => item.value === universe);
  if (!definition) return NextResponse.json({ error: "Unknown market universe." }, { status: 400 });

  const endpoint = process.env.MARKET_DATA_API_URL;
  if (!endpoint) {
    return NextResponse.json({ configured: false, source: "synthetic", stocks: [] });
  }

  let upstream: URL;
  try {
    upstream = new URL(endpoint);
  } catch {
    console.error("MARKET_DATA_API_URL must be an absolute HTTPS URL.");
    return NextResponse.json({ error: "The configured market data endpoint is invalid." }, { status: 500 });
  }
  if (upstream.protocol !== "https:" && process.env.NODE_ENV === "production") {
    console.error("Refusing to send market credentials over a non-HTTPS connection.");
    return NextResponse.json({ error: "The configured market data endpoint must use HTTPS." }, { status: 500 });
  }
  upstream.searchParams.set("universe", universe);
  upstream.searchParams.set("market", definition.category);
  upstream.searchParams.set("exchange", request.nextUrl.searchParams.get("exchange") ?? "ALL");
  upstream.searchParams.set("country", request.nextUrl.searchParams.get("country") ?? "ALL");

  const headers = new Headers({ accept: "application/json" });
  const apiKey = process.env.MARKET_DATA_API_KEY;
  if (apiKey) headers.set("authorization", `Bearer ${apiKey}`);

  try {
    const response = await fetch(upstream, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.error("Configured market data provider returned HTTP status.", response.status);
      return NextResponse.json({ error: "The configured market data provider could not return quotes." }, { status: 502 });
    }
    const payload: unknown = await response.json();
    if (!payload || typeof payload !== "object" || !Array.isArray((payload as { stocks?: unknown }).stocks)) {
      return NextResponse.json({ error: "The market data provider response must contain a stocks array." }, { status: 502 });
    }
    const stocks = (payload as { stocks: unknown[] }).stocks;
    if (stocks.length > 10_000 || !stocks.every(isProviderStock)) {
      return NextResponse.json({ error: "The market data provider response does not match the NEXUS stock schema." }, { status: 502 });
    }
    return NextResponse.json({
      configured: true,
      source: "provider",
      stocks: stocks.map((stock) => ({ ...stock, dataSource: "provider" as const })),
    });
  } catch (error) {
    console.error("Configured market data provider request failed.", error);
    return NextResponse.json({ error: "Unable to contact the configured market data provider." }, { status: 502 });
  }
}
