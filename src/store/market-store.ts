"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { initialStocks } from "@/lib/stock-generator";
import { DEFAULT_MARKET_SELECTION } from "@/lib/markets";
import type { ChartSettings, CustomerProfile, FilterCondition, MarketSelection, ScreenerPreset, Stock, StockFilters } from "@/types/stock";

export type FeedStatus = "simulated" | "simulated-connected" | "connecting" | "connected" | "reconnecting";
export type TerminalView = "overview" | "screener" | "watchlist" | "heatmap" | "technical" | "portfolio" | "settings";

interface MarketState {
  stocks: Stock[];
  selectedStockId: string;
  filters: StockFilters;
  status: FeedStatus;
  view: TerminalView;
  updateFrequencyMs: number;
  chartSettings: ChartSettings;
  marketSelection: MarketSelection;
  marketDataConfigured: boolean;
  marketDataError: string | null;
  customerProfile: CustomerProfile;
  setSelectedStock: (id: string) => void;
  setFilters: (filters: StockFilters) => void;
  setStatus: (status: FeedStatus) => void;
  setView: (view: TerminalView) => void;
  setUpdateFrequency: (milliseconds: number) => void;
  setChartSettings: (settings: Partial<ChartSettings>) => void;
  setMarketSelection: (selection: MarketSelection) => void;
  setMarketDataConfigured: (configured: boolean) => void;
  setMarketDataError: (message: string | null) => void;
  setCustomerProfile: (profile: Partial<CustomerProfile>) => void;
  setStocks: (stocks: Stock[]) => void;
  applyTicks: (ticks: Array<{ id: string; delta: number }>, source?: Stock["dataSource"]) => void;
}

const initialFilters: StockFilters = { conjunction: "AND", conditions: [] };
export const DEFAULT_CUSTOMER_PROFILE: CustomerProfile = {
  fullName: "",
  phone: "",
  country: "US",
  preferredMarket: "global",
  preferredCurrency: "USD",
};

export const useMarketStore = create<MarketState>((set) => ({
  stocks: initialStocks,
  selectedStockId: initialStocks[0]?.id ?? "",
  filters: initialFilters,
  status: "simulated",
  view: "overview",
  updateFrequencyMs: 1600,
  chartSettings: { range: "3M", interval: "1D", indicators: ["SMA", "EMA", "RSI", "MACD"], showPanels: true },
  marketSelection: DEFAULT_MARKET_SELECTION,
  marketDataConfigured: false,
  marketDataError: null,
  customerProfile: DEFAULT_CUSTOMER_PROFILE,
  setSelectedStock: (selectedStockId) => {
    const stock = useMarketStore.getState().stocks.find((item) => item.id === selectedStockId);
    if (stock) useUserDataStore.getState().addRecentlyViewed(stock.symbol);
    set({ selectedStockId });
  },
  setFilters: (filters) => set({ filters }),
  setStatus: (status) => set({ status }),
  setView: (view) => set({ view }),
  setUpdateFrequency: (updateFrequencyMs) => set({ updateFrequencyMs }),
  setChartSettings: (settings) => set((state) => ({
    chartSettings: { ...state.chartSettings, ...settings },
  })),
  setMarketSelection: (marketSelection) => set({ marketSelection }),
  setMarketDataConfigured: (marketDataConfigured) => set({ marketDataConfigured }),
  setMarketDataError: (marketDataError) => set({ marketDataError }),
  setCustomerProfile: (profile) => set((state) => ({
    customerProfile: { ...state.customerProfile, ...profile },
  })),
  setStocks: (stocks) => set({ stocks }),
  applyTicks: (ticks, source = "synthetic") => set((state) => {
    const deltas = new Map(ticks.map((tick) => [tick.id, tick.delta]));
    return {
      stocks: state.stocks.map((stock) => {
        const delta = deltas.get(stock.id);
        if (delta === undefined || stock.dataSource !== source) return stock;
        const price = Math.max(0.01, stock.price + delta);
        const previousClose = stock.candles[stock.candles.length - 2]?.close ?? price;
        return {
          ...stock,
          price: Number(price.toFixed(2)),
          change: Number((price - previousClose).toFixed(2)),
          changePercent: Number(((price / previousClose - 1) * 100).toFixed(2)),
        };
      }),
    };
  }),
}));

interface PersistedState {
  watchlists: Array<{ id: string; name: string; market: "india" | "global"; symbols: string[] }>;
  activeWatchlistId: string;
  presets: ScreenerPreset[];
  favorites: string[];
  recentStockSymbols: string[];
  addToWatchlist: (symbol: string, watchlistId?: string, market?: "india" | "global") => void;
  removeFromWatchlist: (symbol: string, watchlistId?: string) => void;
  createWatchlist: (name: string, market?: "india" | "global") => void;
  setActiveWatchlist: (id: string) => void;
  savePreset: (name: string, filters: StockFilters) => void;
  deletePreset: (id: string) => void;
  toggleFavorite: (symbol: string) => void;
  addRecentlyViewed: (symbol: string) => void;
}

const defaultUserData = {
  watchlists: [{ id: "main", name: "My Watchlist", market: "global" as const, symbols: ["AAPL", "NVDA", "MSFT", "TSLA"] }],
  activeWatchlistId: "main",
  presets: [] as ScreenerPreset[],
  favorites: [] as string[],
  recentStockSymbols: [] as string[],
};

let storageOwner = "anonymous";
let suppressStorageWrites = false;
const memoryStorage = new Map<string, string>();
const userScopedStorage: StateStorage = {
  getItem: (name) => {
    const key = `${name}:${storageOwner}`;
    if (typeof window === "undefined") return memoryStorage.get(key) ?? null;
    return window.localStorage.getItem(key) ??
      (storageOwner === "anonymous" ? window.localStorage.getItem(name) : null);
  },
  setItem: (name, value) => {
    if (suppressStorageWrites) return;
    const key = `${name}:${storageOwner}`;
    if (typeof window === "undefined") memoryStorage.set(key, value);
    else window.localStorage.setItem(key, value);
  },
  removeItem: (name) => {
    const key = `${name}:${storageOwner}`;
    if (typeof window === "undefined") memoryStorage.delete(key);
    else window.localStorage.removeItem(key);
  },
};

export const useUserDataStore = create<PersistedState>()(
  persist(
    (set) => ({
      ...defaultUserData,
      addToWatchlist: (symbol, watchlistId, market = "global") => set((state) => ({
        watchlists: state.watchlists.map((list) =>
          list.id === (watchlistId ?? state.activeWatchlistId) &&
          list.market === market &&
          !list.symbols.includes(symbol)
            ? { ...list, symbols: [...list.symbols, symbol] }
            : list,
        ),
      })),
      removeFromWatchlist: (symbol, watchlistId) => set((state) => ({
        watchlists: state.watchlists.map((list) =>
          list.id === (watchlistId ?? state.activeWatchlistId)
            ? { ...list, symbols: list.symbols.filter((item) => item !== symbol) }
            : list,
        ),
      })),
      createWatchlist: (name, market = "global") => set((state) => {
        const cleaned = name.trim();
        if (!cleaned) return state;
        const id = `list-${Date.now()}`;
        return { watchlists: [...state.watchlists, { id, name: cleaned, market, symbols: [] }], activeWatchlistId: id };
      }),
      setActiveWatchlist: (activeWatchlistId) => set({ activeWatchlistId }),
      savePreset: (name, filters) => set((state) => {
        const cleaned = name.trim();
        if (!cleaned) return state;
        return { presets: [...state.presets, { id: `preset-${Date.now()}`, name: cleaned, filters }] };
      }),
      deletePreset: (id) => set((state) => ({ presets: state.presets.filter((preset) => preset.id !== id) })),
      toggleFavorite: (symbol) => set((state) => ({
        favorites: state.favorites.includes(symbol)
          ? state.favorites.filter((item) => item !== symbol)
          : [...state.favorites, symbol],
      })),
      addRecentlyViewed: (symbol) => set((state) => ({
        recentStockSymbols: [symbol, ...state.recentStockSymbols.filter((item) => item !== symbol)].slice(0, 25),
      })),
    }),
    {
      name: "nexus-stocks-user-data",
      storage: createJSONStorage(() => userScopedStorage),
      partialize: (state) => ({
        watchlists: state.watchlists,
        activeWatchlistId: state.activeWatchlistId,
        presets: state.presets,
        favorites: state.favorites,
        recentStockSymbols: state.recentStockSymbols,
      }),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<PersistedState>;
        const watchlists = Array.isArray(persisted.watchlists)
          ? persisted.watchlists.map((list) => ({
              ...list,
              market: list.market === "india" ? "india" as const : "global" as const,
            }))
          : currentState.watchlists;
        return { ...currentState, ...persisted, watchlists };
      },
      skipHydration: true,
    },
  ),
);

export async function activateUserDataScope(ownerId: string): Promise<void> {
  storageOwner = ownerId;
  suppressStorageWrites = true;
  useUserDataStore.setState({
    ...defaultUserData,
    watchlists: defaultUserData.watchlists.map((list) => ({ ...list, symbols: [...list.symbols] })),
    favorites: [],
    recentStockSymbols: [],
  });
  try {
    await useUserDataStore.persist.rehydrate();
  } finally {
    suppressStorageWrites = false;
  }
}

export function getPersistedCustomerData() {
  const { watchlists, activeWatchlistId, favorites, presets, recentStockSymbols } = useUserDataStore.getState();
  return { watchlists, activeWatchlistId, favorites, presets, recentStockSymbols };
}

export function restorePersistedCustomerData(data: Partial<ReturnType<typeof getPersistedCustomerData>>) {
  useUserDataStore.setState({
    ...(data.watchlists ? { watchlists: data.watchlists } : {}),
    ...(data.activeWatchlistId ? { activeWatchlistId: data.activeWatchlistId } : {}),
    ...(data.favorites ? { favorites: data.favorites } : {}),
    ...(data.presets ? { presets: data.presets } : {}),
    ...(data.recentStockSymbols ? { recentStockSymbols: data.recentStockSymbols } : {}),
  });
}

export function newCondition(): FilterCondition {
  return {
    id: `condition-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    field: "marketCap",
    operator: "gt",
    value: 10_000_000_000,
    enabled: true,
  };
}
