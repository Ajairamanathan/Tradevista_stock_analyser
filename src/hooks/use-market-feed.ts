"use client";

import { useEffect } from "react";
import { useMarketStore } from "@/store/market-store";
import { parsePriceMessage } from "@/lib/market-socket";

export function useMarketFeed(): void {
  const setStatus = useMarketStore((state) => state.setStatus);
  const applyTicks = useMarketStore((state) => state.applyTicks);
  const stockCount = useMarketStore((state) => state.stocks.length);
  const updateFrequencyMs = useMarketStore((state) => state.updateFrequencyMs);
  const marketDataConfigured = useMarketStore((state) => state.marketDataConfigured);

  useEffect(() => {
    const configuredEndpoint = process.env.NEXT_PUBLIC_MARKET_WS_URL;
    const localSimulation = !configuredEndpoint;
    if (localSimulation && marketDataConfigured) {
      setStatus("simulated");
      return;
    }
    const endpoint = configuredEndpoint || `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}/market`;
    let socket: WebSocket | null = null;
    let retryTimer = 0;
    let stopped = false;
    let attempts = 0;
    const connect = () => {
      if (stopped) return;
      setStatus(attempts ? "reconnecting" : localSimulation ? "simulated" : "connecting");
      socket = new WebSocket(endpoint);
      socket.onopen = () => {
        attempts = 0;
        setStatus(localSimulation ? "simulated-connected" : "connected");
        const stocks = useMarketStore.getState().stocks.slice(0, 48);
        socket?.send(JSON.stringify({
          type: "subscribe",
          symbols: stocks.map((stock) => stock.symbol),
          referencePrices: Object.fromEntries(stocks.map((stock) => [stock.symbol, stock.price])),
          frequencyMs: updateFrequencyMs,
        }));
      };
      socket.onmessage = (event: MessageEvent<string>) => {
        try {
          const ticks = parsePriceMessage(event.data, useMarketStore.getState().stocks);
          if (ticks.length) applyTicks(ticks, localSimulation ? "synthetic" : "provider");
        } catch (error) {
          console.error("Unable to process configured market socket message.", error);
        }
      };
      socket.onerror = () => socket?.close();
      socket.onclose = () => {
        if (stopped) return;
        attempts += 1;
        retryTimer = window.setTimeout(connect, Math.min(1_000 * 2 ** Math.min(attempts, 5), 30_000));
      };
    };

    connect();
    return () => {
      stopped = true;
      window.clearTimeout(retryTimer);
      socket?.close();
    };
  }, [applyTicks, marketDataConfigured, setStatus, stockCount, updateFrequencyMs]);
}
