import { beforeEach, describe, expect, it } from "vitest";
import { initialStocks } from "@/lib/stock-generator";
import {
  activateUserDataScope,
  getPersistedCustomerData,
  restorePersistedCustomerData,
  useMarketStore,
  useUserDataStore,
} from "@/store/market-store";

describe("market store", () => {
  beforeEach(() => {
    useMarketStore.setState({ stocks: initialStocks });
  });

  it("applies price ticks without corrupting change values", () => {
    const initial = useMarketStore.getState().stocks[0];
    const untouched = useMarketStore.getState().stocks[1];
    useMarketStore.getState().applyTicks([{ id: initial.id, delta: 1 }]);
    const updated = useMarketStore.getState().stocks[0];
    expect(updated.price).toBeCloseTo(initial.price + 1);
    expect(Number.isFinite(updated.changePercent)).toBe(true);
    expect(useMarketStore.getState().stocks[1]).toBe(untouched);
  });

  it("only applies provider ticks to provider records", () => {
    const source = useMarketStore.getState().stocks[0];
    const providerStock = { ...source, id: "provider-stock", dataSource: "provider" as const };
    useMarketStore.getState().setStocks([providerStock]);

    useMarketStore.getState().applyTicks([{ id: providerStock.id, delta: 1 }]);
    expect(useMarketStore.getState().stocks[0].price).toBe(providerStock.price);

    useMarketStore.getState().applyTicks([{ id: providerStock.id, delta: 1 }], "provider");
    expect(useMarketStore.getState().stocks[0].price).toBeCloseTo(providerStock.price + 1);
  });

  it("migrates old browser watchlists into the global market scope", async () => {
    const owner = "anonymous";
    const storageKey = "nexus-stocks-user-data";
    const previousStorage = window.localStorage.getItem(storageKey);
    const previousData = getPersistedCustomerData();
    window.localStorage.setItem(storageKey, JSON.stringify({
      state: {
        watchlists: [{ id: "legacy", name: "Legacy", symbols: ["AAPL"] }],
        activeWatchlistId: "legacy",
      },
      version: 0,
    }));

    try {
      await activateUserDataScope(owner);
      expect(useUserDataStore.getState().watchlists[0]).toMatchObject({
        id: "legacy",
        market: "global",
        symbols: ["AAPL"],
      });
    } finally {
      if (previousStorage === null) window.localStorage.removeItem(storageKey);
      else window.localStorage.setItem(storageKey, previousStorage);
      await activateUserDataScope("anonymous");
      restorePersistedCustomerData(previousData);
    }
  });

  it("updates chart settings through the global store", () => {
    const previous = useMarketStore.getState().chartSettings;
    useMarketStore.getState().setChartSettings({ interval: "1W" });
    expect(useMarketStore.getState().chartSettings.interval).toBe("1W");
    expect(useMarketStore.getState().chartSettings.range).toBe(previous.range);
    useMarketStore.getState().setChartSettings({ interval: previous.interval });
  });
});
