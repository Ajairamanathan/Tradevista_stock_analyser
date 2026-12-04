"use client";

import { useEffect } from "react";
import { initialStocks } from "@/lib/stock-generator";
import { useMarketStore } from "@/store/market-store";
import type { Stock } from "@/types/stock";

const REFRESH_INTERVAL_MS = 30_000;

export function useMarketUniverse(): void {
  const selection = useMarketStore((state) => state.marketSelection);
  const setStocks = useMarketStore((state) => state.setStocks);
  const setConfigured = useMarketStore((state) => state.setMarketDataConfigured);
  const setError = useMarketStore((state) => state.setMarketDataError);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const params = new URLSearchParams({
          universe: selection.universe,
          exchange: selection.exchange,
          country: selection.country,
        });
        const response = await fetch(`/api/market-data?${params.toString()}`, { cache: "no-store" });
        const result = await response.json() as { configured?: boolean; stocks?: Stock[]; error?: string };
        if (!response.ok) throw new Error(result.error || "Market data refresh failed.");
        if (!active) return;
        if (result.configured && Array.isArray(result.stocks)) {
          setStocks(result.stocks);
          setConfigured(true);
          setError(null);
          return;
        }
        setStocks(initialStocks);
        setConfigured(false);
        setError(null);
      } catch (error) {
        if (!active) return;
        const message = error instanceof Error ? error.message : "Market data refresh failed.";
        console.error("Market data provider refresh failed.", error);
        setError(message);
      }
    };

    void refresh();
    const refreshTimer = window.setInterval(() => void refresh(), REFRESH_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(refreshTimer);
    };
  }, [selection.category, selection.country, selection.exchange, selection.universe, setConfigured, setError, setStocks]);
}
