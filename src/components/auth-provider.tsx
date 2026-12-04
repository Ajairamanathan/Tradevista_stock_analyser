"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { DEFAULT_CUSTOMER_PROFILE, getPersistedCustomerData, restorePersistedCustomerData, activateUserDataScope, useMarketStore, useUserDataStore } from "@/store/market-store";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { DEFAULT_MARKET_SELECTION, selectionForUniverse } from "@/lib/markets";
import type { CustomerData, CustomerProfile } from "@/types/stock";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  country: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  configured: boolean;
  ready: boolean;
  syncError: string | null;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  configured: false,
  ready: false,
  syncError: null,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [configured, setConfigured] = useState(false);
  const [ready, setReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const identity = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadSession = async () => {
      try {
        const response = await fetch("/api/auth/session", { cache: "no-store" });
        const result = await response.json() as { configured?: boolean; user?: AuthUser | null };
        if (!active) return;
        setConfigured(Boolean(result.configured));
        setUser(result.user ?? null);
      } catch (error) {
        if (!active) return;
        console.error("Unable to load the current auth session.", error);
        setSyncError("Unable to check your sign-in session. Reload the page or check the server.");
        setReady(true);
      }
    };
    void loadSession();

    const supabase = createSupabaseBrowserClient();
    const subscription = supabase?.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const current = session?.user;
      setUser(current ? {
        id: current.id,
        email: current.email ?? "",
        fullName: typeof current.user_metadata.full_name === "string" ? current.user_metadata.full_name : "",
        phone: typeof current.user_metadata.phone === "string" ? current.user_metadata.phone : "",
        country: typeof current.user_metadata.country === "string" ? current.user_metadata.country : "US",
      } : null);
      if (!current) setReady(false);
    }).data.subscription;

    const refresh = () => void loadSession();
    window.addEventListener("nexus-auth-change", refresh);
    return () => {
      active = false;
      subscription?.unsubscribe();
      window.removeEventListener("nexus-auth-change", refresh);
    };
  }, []);

  useEffect(() => {
    let active = true;
    let hydrated = false;
    let timer: number | undefined;
    const clearTimer = () => {
      if (timer !== undefined) window.clearTimeout(timer);
    };

    const hydrateAndSync = async () => {
      if (!user) {
        if (identity.current !== "anonymous") {
          await activateUserDataScope("anonymous");
          identity.current = "anonymous";
        }
        if (active) setReady(true);
        return;
      }
      if (identity.current === user.id && hydrated) return;

      identity.current = user.id;
      setReady(false);
      setSyncError(null);
      await activateUserDataScope(user.id);
      try {
        const response = await fetch("/api/customer-data", { cache: "no-store" });
        if (!response.ok) {
          const error = await response.json() as { error?: string };
          throw new Error(error.error || "Unable to restore your saved account data.");
        }
        const result = await response.json() as {
          profile: CustomerProfile;
          data: CustomerData & { preferences: CustomerData["preferences"] };
        };
        if (!active) return;
        restorePersistedCustomerData({
          watchlists: result.data.watchlists,
          activeWatchlistId: result.data.activeWatchlistId,
          favorites: result.data.favorites,
          presets: result.data.presets,
          recentStockSymbols: result.data.recentStockSymbols,
        });
        const profile = { ...DEFAULT_CUSTOMER_PROFILE, ...result.profile };
        useMarketStore.getState().setCustomerProfile(profile);
        const preferences = result.data.preferences;
        if (preferences && Array.isArray(preferences.filters?.conditions) && ["AND", "OR"].includes(preferences.filters.conjunction)) {
          useMarketStore.getState().setFilters(preferences.filters);
        }
        if (preferences?.chartSettings && Array.isArray(preferences.chartSettings?.indicators)) {
          useMarketStore.getState().setChartSettings(preferences.chartSettings);
        }
        const savedSelection = preferences?.marketSelection;
        if (
          savedSelection &&
          ["india", "global"].includes(savedSelection.category) &&
          typeof savedSelection.universe === "string" &&
          typeof savedSelection.exchange === "string" &&
          typeof savedSelection.country === "string"
        ) {
          useMarketStore.getState().setMarketSelection(savedSelection);
        } else {
          useMarketStore.getState().setMarketSelection(
            profile.preferredMarket === "india" ? selectionForUniverse("india") : DEFAULT_MARKET_SELECTION,
          );
        }
        if (preferences?.dashboard?.activeView) {
            const allowedViews = ["overview", "screener", "watchlist", "heatmap", "technical", "portfolio", "settings"] as const;
            if (allowedViews.includes(preferences.dashboard.activeView as (typeof allowedViews)[number])) {
              useMarketStore.getState().setView(preferences.dashboard.activeView as (typeof allowedViews)[number]);
            }
        }
      } catch (error) {
        if (!active) return;
        const message = error instanceof Error ? error.message : "Unable to restore your saved account data.";
        console.error("Customer data restore failed.", error);
        setSyncError(message);
      }
      if (!active) return;
      hydrated = true;
      setReady(true);

      const save = () => {
        if (!hydrated || !active) return;
        clearTimer();
        timer = window.setTimeout(async () => {
          const market = useMarketStore.getState();
          const profile = market.customerProfile;
          const data = {
            ...getPersistedCustomerData(),
            preferences: {
              filters: market.filters,
              chartSettings: market.chartSettings,
              marketSelection: market.marketSelection,
              dashboard: { activeView: market.view },
            },
          };
          try {
            const response = await fetch("/api/customer-data", {
              method: "PUT",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ profile, data }),
            });
            if (!response.ok) {
              const result = await response.json() as { error?: string };
              throw new Error(result.error || "Unable to save your account data.");
            }
            if (active) setSyncError(null);
          } catch (error) {
            if (!active) return;
            const message = error instanceof Error ? error.message : "Unable to save your account data.";
            console.error("Customer data sync failed.", error);
            setSyncError(message);
          }
        }, 800);
      };

      const unsubscribeUser = useUserDataStore.subscribe((state, previous) => {
        if (
          state.watchlists !== previous.watchlists ||
          state.activeWatchlistId !== previous.activeWatchlistId ||
          state.favorites !== previous.favorites ||
          state.presets !== previous.presets ||
          state.recentStockSymbols !== previous.recentStockSymbols
        ) save();
      });
      const unsubscribeMarket = useMarketStore.subscribe((state, previous) => {
        if (
          state.filters !== previous.filters ||
          state.chartSettings !== previous.chartSettings ||
          state.marketSelection !== previous.marketSelection ||
          state.customerProfile !== previous.customerProfile ||
          state.view !== previous.view
        ) save();
      });
      return () => {
        unsubscribeUser();
        unsubscribeMarket();
      };
    };

    let unsubscribe: (() => void) | undefined;
    void hydrateAndSync().then((cleanup) => { unsubscribe = cleanup; });
    return () => {
      active = false;
      clearTimer();
      unsubscribe?.();
    };
  }, [user]);

  const value = useMemo(() => ({ user, configured, ready, syncError }), [configured, ready, syncError, user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
