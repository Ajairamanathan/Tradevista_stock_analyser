import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const EMPTY_CUSTOMER_DATA = {
  watchlists: [{ id: "main", name: "My Watchlist", market: "global", symbols: ["AAPL", "NVDA", "MSFT", "TSLA"] }],
  activeWatchlistId: "main",
  favorites: [],
  savedFilters: [],
  recentStockSymbols: [],
  preferences: {},
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isJsonSafe(value: unknown, maximumBytes = 1_000_000): boolean {
  try {
    return JSON.stringify(value).length <= maximumBytes;
  } catch {
    return false;
  }
}

function isStringArray(value: unknown, maximumCount: number): value is string[] {
  return Array.isArray(value) &&
    value.length <= maximumCount &&
    value.every((item) => typeof item === "string" && item.length <= 100);
}

function isWatchlists(value: unknown): value is Array<{ id: string; name: string; market: "india" | "global"; symbols: string[] }> {
  return Array.isArray(value) && value.length <= 100 && value.every((item: unknown) =>
    isRecord(item) &&
    typeof item.id === "string" && item.id.length <= 100 &&
    typeof item.name === "string" && item.name.length <= 100 &&
    (item.market === "india" || item.market === "global") &&
    isStringArray(item.symbols, 6000),
  );
}

function isCustomerProfile(value: unknown): value is Record<string, string> {
  return isRecord(value) &&
    typeof value.fullName === "string" && value.fullName.length <= 200 &&
    typeof value.phone === "string" && value.phone.length <= 40 &&
    typeof value.country === "string" && /^[A-Z]{2}$/.test(value.country) &&
    (value.preferredMarket === "india" || value.preferredMarket === "global") &&
    ["INR", "USD", "GBP", "JPY", "EUR"].includes(String(value.preferredCurrency));
}

export async function GET() {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const [profileResult, customerResult] = await Promise.all([
    supabase.from("profiles").select("full_name,phone,country,preferred_market,preferred_currency").eq("user_id", user.id).maybeSingle(),
    supabase.from("customer_data").select("watchlists,active_watchlist_id,favorites,saved_filters,recent_stock_symbols,preferences").eq("user_id", user.id).maybeSingle(),
  ]);
  if (profileResult.error || customerResult.error) {
    console.error("Unable to load customer data.", profileResult.error?.message, customerResult.error?.message);
    return NextResponse.json({ error: "Unable to load your saved account data. Check the Supabase migrations and Row Level Security policies." }, { status: 500 });
  }

  const profile = profileResult.data;
  const customer = customerResult.data;
  return NextResponse.json({
    profile: profile
      ? {
          fullName: profile.full_name ?? "",
          phone: profile.phone ?? "",
          country: profile.country ?? "US",
          preferredMarket: profile.preferred_market ?? "global",
          preferredCurrency: profile.preferred_currency ?? "USD",
        }
      : { fullName: user.user_metadata.full_name ?? "", phone: user.user_metadata.phone ?? "", country: user.user_metadata.country ?? "US", preferredMarket: "global", preferredCurrency: "USD" },
    data: customer ? {
      watchlists: customer.watchlists,
      activeWatchlistId: customer.active_watchlist_id,
      favorites: customer.favorites,
      presets: customer.saved_filters,
      recentStockSymbols: customer.recent_stock_symbols,
      preferences: customer.preferences,
    } : EMPTY_CUSTOMER_DATA,
  });
}

export async function PUT(request: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }
  if (!isRecord(body) || !isCustomerProfile(body.profile) || !isRecord(body.data) || !isJsonSafe(body.data)) {
    return NextResponse.json({ error: "Customer data has an invalid shape or exceeds the size limit." }, { status: 400 });
  }

  const data = body.data;
  if (
    !isWatchlists(data.watchlists) ||
    typeof data.activeWatchlistId !== "string" ||
    !isStringArray(data.favorites, 6000) ||
    !Array.isArray(data.presets) || data.presets.length > 100 ||
    !isStringArray(data.recentStockSymbols, 25) ||
    !isRecord(data.preferences) || !isJsonSafe(data.preferences, 200_000)
  ) {
    return NextResponse.json({ error: "One or more customer preference values are invalid." }, { status: 400 });
  }

  const profile = body.profile;
  const { error: profileError } = await supabase.from("profiles").upsert({
    user_id: user.id,
    full_name: profile.fullName,
    phone: profile.phone,
    country: profile.country,
    preferred_market: profile.preferredMarket,
    preferred_currency: profile.preferredCurrency,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (profileError) {
    console.error("Unable to save customer profile.", profileError.message);
    return NextResponse.json({ error: "Unable to save your profile." }, { status: 500 });
  }

  const { error: customerError } = await supabase.from("customer_data").upsert({
    user_id: user.id,
    watchlists: data.watchlists,
    active_watchlist_id: data.activeWatchlistId,
    favorites: data.favorites,
    saved_filters: data.presets,
    recent_stock_symbols: data.recentStockSymbols,
    preferences: data.preferences,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (customerError) {
    console.error("Unable to save customer preferences.", customerError.message);
    return NextResponse.json({ error: "Unable to save your preferences." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
