"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Briefcase,
  CandlestickChart,
  CircleHelp,
  Clock3,
  Command,
  Compass,
  Crosshair,
  Gauge,
  LayoutDashboard,
  type LucideIcon,
  LogOut,
  Menu,
  MoreHorizontal,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  TrendingUp,
  X,
} from "lucide-react";
import { applyStockSearch, filterStocks } from "@/lib/filter-engine";
import { formatMarketCap } from "@/lib/format";
import { useMarketFeed } from "@/hooks/use-market-feed";
import { useMarketUniverse } from "@/hooks/use-market-universe";
import { useDebounce } from "@/hooks/use-debounce";
import { useMarketStore, useUserDataStore, type TerminalView } from "@/store/market-store";
import { useAuth } from "@/components/auth-provider";
import { filterMarketStocks, formatStockPrice, MARKET_UNIVERSES, marketTitle, selectionForUniverse } from "@/lib/markets";
import { StockChart } from "@/components/stock-chart";
import { ScreenerFilters } from "@/components/screener-filters";
import { StockTable } from "@/components/stock-table";
import type { MarketCategory, MarketUniverse, Stock } from "@/types/stock";

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const navItems: Array<{ id: TerminalView; label: string; icon: LucideIcon }> = [
  { id: "overview", label: "Market Overview", icon: LayoutDashboard },
  { id: "screener", label: "Stock Screener", icon: SlidersHorizontal },
  { id: "watchlist", label: "Watchlist", icon: Star },
  { id: "heatmap", label: "Market Heatmap", icon: Compass },
  { id: "technical", label: "Technical Analysis", icon: CandlestickChart },
  { id: "portfolio", label: "Portfolio", icon: Briefcase },
  { id: "settings", label: "Settings", icon: Settings },
];

function StatCard({ title, value, change, foot, icon: Icon }: {
  title: string; value: string; change?: number; foot: string; icon: LucideIcon;
}) {
  const positive = (change ?? 0) >= 0;
  return (
    <article className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[11px] font-medium text-muted">{title}</div>
          <div className="mt-2 text-xl font-semibold tracking-tight text-slate-100">{value}</div>
        </div>
        <div className="rounded-md border border-border bg-surface p-2 text-muted"><Icon size={15} /></div>
      </div>
      <div className="mt-3 flex items-center justify-between">
        {change !== undefined ? (
          <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${positive ? "text-positive" : "text-negative"}`}>
            {positive ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
            {positive ? "+" : ""}{change.toFixed(2)}%
          </span>
        ) : <span className="text-[11px] text-muted">{foot}</span>}
        {change !== undefined && <span className="text-[10px] text-muted">{foot}</span>}
      </div>
    </article>
  );
}

function IndexStrip({ stocks, category }: { stocks: Stock[]; category: "india" | "global" }) {
  const indexes = useMemo(() => {
    const groups = category === "india"
      ? [
          { symbol: "NIFTY 50", name: "Synthetic index sample", index: "nifty50" },
          { symbol: "SENSEX", name: "Synthetic index sample", index: "sensex" },
          { symbol: "NIFTY 500", name: "Synthetic index sample", index: "nifty500" },
        ]
      : [
          { symbol: "S&P 500", name: "Synthetic index sample", index: "sp500" },
          { symbol: "Dow Jones", name: "Synthetic index sample", index: "dowjones" },
          { symbol: "FTSE / Nikkei", name: "Synthetic global index sample", index: "ftse" },
        ];
    return groups.map((group) => {
      const sample = stocks.filter((stock) => stock.indices.includes(group.index));
      const change = sample.reduce((sum, stock) => sum + stock.changePercent, 0) / Math.max(1, sample.length);
      return { ...group, value: 1_000 + sample.length * 2.7 + change * 6, change };
    });
  }, [category, stocks]);
  return (
    <div className="flex flex-wrap divide-x divide-border overflow-hidden rounded-lg border border-border bg-card">
      {indexes.map((index) => <div key={index.symbol} className="min-w-[155px] flex-1 px-4 py-3">
        <div className="flex items-center justify-between text-[10px] text-muted"><span>{index.symbol}</span><span>{index.name}</span></div>
        <div className="mt-1 flex items-baseline gap-2"><span className="font-mono text-lg font-semibold">{index.value.toLocaleString("en-US", { maximumFractionDigits: 2 })}</span><span className={`font-mono text-[11px] ${index.change >= 0 ? "text-positive" : "text-negative"}`}>{index.change >= 0 ? "+" : ""}{index.change.toFixed(2)}%</span></div>
      </div>)}
      <div className="flex items-center gap-2 px-4 py-3 text-[10px] text-muted"><span className="h-1.5 w-1.5 rounded-full bg-accent" /> Synthetic index samples</div>
    </div>
  );
}

function TopList({ title, stocks, mode }: { title: string; stocks: Stock[]; mode: "gainers" | "losers" | "active" }) {
  const rows = useMemo(() => {
    const sorted = [...stocks].sort((a, b) => mode === "active" ? b.volume - a.volume : mode === "gainers" ? b.changePercent - a.changePercent : a.changePercent - b.changePercent);
    return sorted.slice(0, 5);
  }, [mode, stocks]);
  return (
    <div className="rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3"><h3 className="text-xs font-semibold text-slate-100">{title}</h3><button onClick={() => useMarketStore.getState().setView("screener")} className="text-[10px] text-muted hover:text-accent">View all <ArrowRight className="inline" size={11} /></button></div>
      <div className="divide-y divide-border/60 px-4">
        {rows.map((stock) => <button key={stock.id} onClick={() => useMarketStore.getState().setSelectedStock(stock.id)} className="flex w-full items-center justify-between py-2.5 text-left hover:bg-surface/60">
          <div><div className="text-xs font-semibold text-slate-200">{stock.symbol}</div><div className="mt-0.5 max-w-36 truncate text-[10px] text-muted">{stock.name}</div></div>
          <div className="text-right"><div className="font-mono text-xs text-slate-300">{mode === "active" ? compact.format(stock.volume) : formatStockPrice(stock.price, stock.currency)}</div><div className={`mt-0.5 font-mono text-[10px] ${stock.changePercent >= 0 ? "text-positive" : "text-negative"}`}>{stock.changePercent >= 0 ? "+" : ""}{stock.changePercent.toFixed(2)}%</div></div>
        </button>)}
      </div>
    </div>
  );
}

function MarketOverview({ stocks, allStocks, searchedStocks, category }: { stocks: Stock[]; allStocks: Stock[]; searchedStocks: Stock[]; category: "india" | "global" }) {
  const selectedStockId = useMarketStore((state) => state.selectedStockId);
  const selectedStock = stocks.find((stock) => stock.id === selectedStockId) ?? stocks[0];
  const breadth = useMemo(() => {
    const advancing = stocks.reduce((sum, stock) => sum + Number(stock.changePercent > 0), 0);
    const averageChange = stocks.reduce((sum, stock) => sum + stock.changePercent, 0) / Math.max(1, stocks.length);
    return { advancing, declining: stocks.length - advancing, averageChange };
  }, [stocks]);
  const cap = useMemo(() => stocks.reduce((total, stock) => total + stock.marketCap, 0), [stocks]);
  return (
    <div className="fade-in space-y-4">
      <IndexStrip stocks={allStocks} category={category} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Aggregate market cap" value={compact.format(cap)} foot="Unconverted native currency units" icon={Activity} />
        <StatCard title="Advancers" value={breadth.advancing.toLocaleString()} foot={`${(breadth.advancing / stocks.length * 100).toFixed(1)}% of universe · ${breadth.declining.toLocaleString()} declining`} icon={TrendingUp} />
        <StatCard title="Average daily volume" value={compact.format(stocks.reduce((sum, stock) => sum + stock.volume, 0) / stocks.length)} foot="Shares across universe" icon={ArrowLeftRight} />
        <StatCard title="Equal-weighted market move" value={`${breadth.averageChange >= 0 ? "+" : ""}${breadth.averageChange.toFixed(2)}%`} change={breadth.averageChange} foot="Mean daily change · selected source" icon={Clock3} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,.85fr)]">
        <section className="min-w-0 rounded-lg border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between"><div><h2 className="text-sm font-semibold">Market pulse</h2><p className="mt-1 text-[10px] text-muted">{selectedStock?.dataSource === "provider" ? "Provider-supplied historical price data" : "Synthetic daily price history"} · sample: {selectedStock?.symbol}</p></div><button onClick={() => useMarketStore.getState().setView("technical")} className="text-[11px] text-accent hover:underline">Open analysis</button></div>
          {selectedStock && <StockChart stock={selectedStock} compact />}
        </section>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
          <TopList title="Top gainers" stocks={searchedStocks} mode="gainers" />
          <TopList title="Top decliners" stocks={searchedStocks} mode="losers" />
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <TopList title="Most active" stocks={searchedStocks} mode="active" />
        <MarketActivity stocks={stocks} />
      </div>
    </div>
  );
}

function MarketActivity({ stocks }: { stocks: Stock[] }) {
  const activity = useMemo(() => {
    const counts = new Map<string, { count: number; volume: number; change: number }>();
    for (const stock of stocks) {
      const item = counts.get(stock.sector) ?? { count: 0, volume: 0, change: 0 };
      item.count += 1;
      item.volume += stock.volume;
      item.change += stock.changePercent;
      counts.set(stock.sector, item);
    }
    return [...counts].map(([sector, item]) => ({ sector, ...item, average: item.change / item.count })).sort((a, b) => b.volume - a.volume).slice(0, 5);
  }, [stocks]);
  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="border-b border-border px-4 py-3"><h3 className="text-xs font-semibold">Sector activity</h3></div>
      <div className="divide-y divide-border/60 px-4">
        {activity.map((item) => <div key={item.sector} className="flex items-center justify-between py-2.5">
          <div><div className="text-xs text-slate-300">{item.sector}</div><div className="mt-0.5 text-[10px] text-muted">{item.count.toLocaleString()} listed · {compact.format(item.volume)} shares</div></div>
          <span className={`font-mono text-xs ${item.average >= 0 ? "text-positive" : "text-negative"}`}>{item.average >= 0 ? "+" : ""}{item.average.toFixed(2)}%</span>
        </div>)}
      </div>
    </section>
  );
}

function ScreenerView({ stocks, searchValue }: { stocks: Stock[]; searchValue: string }) {
  const filters = useMarketStore((state) => state.filters);
  const deferredSearch = useDebounce(searchValue, 150);
  const filtered = useMemo(() => {
    const result = filterStocks(stocks, filters);
    return applyStockSearch(result, deferredSearch);
  }, [deferredSearch, filters, stocks]);
  return <div className="fade-in space-y-4"><ScreenerFilters /><StockTable data={filtered} /></div>;
}

function WatchlistView({ stocks }: { stocks: Stock[] }) {
  const lists = useUserDataStore((state) => state.watchlists);
  const activeId = useUserDataStore((state) => state.activeWatchlistId);
  const setActive = useUserDataStore((state) => state.setActiveWatchlist);
  const createList = useUserDataStore((state) => state.createWatchlist);
  const [query, setQuery] = useState("");
  const active = lists.find((list) => list.id === activeId) ?? lists[0];
  const rows = stocks.filter((stock) => active?.market === stock.market && active.symbols.includes(stock.symbol));
  const matches = stocks.filter((stock) => query && (stock.symbol.toLowerCase().includes(query.toLowerCase()) || stock.name.toLowerCase().includes(query.toLowerCase()))).slice(0, 7);
  return (
    <section className="fade-in rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
        <div className="flex items-center gap-2">
          <select value={activeId} onChange={(event) => setActive(event.target.value)} className="rounded border border-border bg-surface px-2.5 py-2 text-xs text-slate-200">{lists.map((list) => <option key={list.id} value={list.id}>{list.name} · {list.market.toUpperCase()} · {list.symbols.length}</option>)}</select>
          <button onClick={() => { const name = window.prompt("Name your watchlist"); if (name) createList(name, useMarketStore.getState().marketSelection.category); }} className="rounded border border-border px-2.5 py-2 text-xs text-slate-300 hover:bg-surface">New list</button>
        </div>
        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-2.5 text-muted" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Add symbol or company…" className="h-9 w-full rounded border border-border bg-surface pl-8 pr-3 text-xs text-slate-200 outline-none focus:border-accent/50" />
          {matches.length > 0 && <div className="absolute left-0 right-0 top-10 z-20 rounded border border-border bg-surface shadow-xl">{matches.map((stock) => <button key={stock.id} onClick={() => { if (active && active.market === stock.market) useUserDataStore.getState().addToWatchlist(stock.symbol, activeId, stock.market); else setQuery(stock.symbol); if (active?.market === stock.market) setQuery(""); }} className="flex w-full justify-between px-3 py-2 text-left text-xs hover:bg-card"><span>{stock.symbol} <span className="text-muted">{stock.name}</span></span><span className="text-accent">{active?.market === stock.market ? "Add" : stock.market.toUpperCase()}</span></button>)}</div>}
        </div>
      </div>
      {rows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-xs"><thead className="bg-surface text-[10px] tracking-wide text-muted"><tr>{["SYMBOL", "COMPANY", "PRICE", "CHANGE", "VOLUME", "SECTOR", ""].map((column) => <th key={column} className="px-4 py-3 font-medium">{column}</th>)}</tr></thead><tbody>      {rows.map((stock) => <tr key={stock.id} onClick={() => useMarketStore.getState().setSelectedStock(stock.id)} className="cursor-pointer border-t border-border/60 hover:bg-surface/60"><td className="px-4 py-3 font-semibold">{stock.symbol}</td><td className="px-4 py-3 text-muted">{stock.name}</td><td className="px-4 py-3 font-mono">{formatStockPrice(stock.price, stock.currency)}</td><td className={`px-4 py-3 font-mono ${stock.changePercent >= 0 ? "text-positive" : "text-negative"}`}>{stock.changePercent >= 0 ? "+" : ""}{stock.changePercent.toFixed(2)}%</td><td className="px-4 py-3 font-mono text-slate-300">{compact.format(stock.volume)}</td><td className="px-4 py-3 text-muted">{stock.sector}</td><td className="px-4 py-3"><button aria-label={`Remove ${stock.symbol}`} onClick={(event) => { event.stopPropagation(); useUserDataStore.getState().removeFromWatchlist(stock.symbol, activeId); }} className="text-muted hover:text-negative"><X size={14} /></button></td></tr>)}</tbody></table></div> : <div className="px-6 py-20 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface text-muted"><Star size={20} /></div><h3 className="mt-3 text-sm font-semibold">Your watchlist is clear</h3><p className="mt-1 text-xs text-muted">Search for a company above or star a row in the screener to follow it here.</p></div>}
    </section>
  );
}

function HeatmapView({ stocks }: { stocks: Stock[] }) {
  const grouped = useMemo(() => {
    const groups = new Map<string, Stock[]>();
    stocks.forEach((stock) => {
      const members = groups.get(stock.sector) ?? [];
      members.push(stock);
      groups.set(stock.sector, members);
    });
    return [...groups].map(([sector, members]) => ({
      sector,
      members: members.sort((a, b) => b.marketCap - a.marketCap).slice(0, 15),
      change: members.reduce((sum, stock) => sum + stock.changePercent, 0) / members.length,
      cap: members.reduce((sum, stock) => sum + stock.marketCap, 0),
    })).sort((a, b) => b.cap - a.cap);
  }, [stocks]);
  const maxCap = Math.max(...grouped.map((group) => group.cap), 1);
  return <section className="fade-in rounded-lg border border-border bg-card p-4">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-sm font-semibold">Market heatmap</h2><p className="mt-1 text-[11px] text-muted">Sector blocks sized by {stocks.some((stock) => stock.dataSource === "provider") ? "provider-supplied" : "synthetic"} market capitalization · color by daily change.</p></div><div className="flex items-center gap-3 text-[10px] text-muted"><span className="text-negative">−5%</span><div className="h-2 w-24 rounded bg-gradient-to-r from-[#9d3039] via-[#273447] to-[#187d61]" /><span className="text-positive">+5%</span></div></div>
    <div className="grid min-h-[520px] gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {grouped.map((group) => {
        const intensity = Math.min(1, Math.abs(group.change) / 5);
        const background = group.change >= 0 ? `rgba(22,199,132,${0.12 + intensity * 0.42})` : `rgba(234,57,67,${0.12 + intensity * 0.42})`;
        return <article key={group.sector} className="min-w-0 rounded border border-border p-2.5" style={{ background: `linear-gradient(140deg, ${background}, rgba(17,25,39,.8))`, gridRow: `span ${Math.max(1, Math.round(group.cap / maxCap * 2))}` }}>
          <div className="mb-2 flex items-center justify-between"><div className="font-semibold text-slate-100">{group.sector}</div><div className={`font-mono text-xs ${group.change >= 0 ? "text-positive" : "text-negative"}`}>{group.change >= 0 ? "+" : ""}{group.change.toFixed(2)}%</div></div>
          <div className="grid grid-cols-3 gap-1">
            {group.members.map((stock) => <button key={stock.id} title={`${stock.name} · ${formatStockPrice(stock.price, stock.currency)} · ${stock.changePercent >= 0 ? "+" : ""}${stock.changePercent.toFixed(2)}% · cap ${formatMarketCap(stock.marketCap, stock.currency)}`} onClick={() => { useMarketStore.getState().setSelectedStock(stock.id); useMarketStore.getState().setView("technical"); }} className="min-w-0 rounded-sm border border-white/5 px-1.5 py-2 text-left hover:brightness-125" style={{ backgroundColor: stock.changePercent >= 0 ? `rgba(22,199,132,${0.1 + Math.min(Math.abs(stock.changePercent) / 15, .55)})` : `rgba(234,57,67,${0.1 + Math.min(Math.abs(stock.changePercent) / 15, .55)})`, flexGrow: Math.max(0.7, Math.sqrt(stock.marketCap / group.members[0].marketCap) * 2) }}><div className="truncate text-[10px] font-semibold text-white">{stock.symbol}</div><div className="mt-0.5 font-mono text-[9px] text-white/75">{stock.changePercent >= 0 ? "+" : ""}{stock.changePercent.toFixed(1)}%</div></button>)}
          </div>
        </article>;
      })}
    </div>
  </section>;
}

function StockDetail({ stock }: { stock: Stock }) {
  return <section className="fade-in space-y-4">
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><div className="flex items-center gap-2"><h2 className="text-lg font-bold">{stock.name}</h2><span className="rounded border border-border bg-surface px-2 py-0.5 text-[10px] text-muted">{stock.symbol}</span></div><p className="mt-1 text-xs text-muted">{stock.exchange} · {stock.sector} · {stock.dataSource === "provider" ? "Configured provider data" : "Synthetic company record"}</p></div>
        <div className="text-right"><div className="font-mono text-2xl font-semibold">{formatStockPrice(stock.price, stock.currency)}</div><div className={`mt-1 font-mono text-xs ${stock.changePercent >= 0 ? "text-positive" : "text-negative"}`}>{stock.change >= 0 ? "+" : "−"}{formatStockPrice(Math.abs(stock.change), stock.currency)} ({stock.changePercent >= 0 ? "+" : ""}{stock.changePercent.toFixed(2)}%) today</div></div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-3 xl:grid-cols-6">
        {[["Market cap", `${stock.currency} ${compact.format(stock.marketCap)}`], ["Volume", compact.format(stock.volume)], ["P/E ratio", stock.peRatio.toFixed(1)], ["EPS", formatStockPrice(stock.eps, stock.currency)], ["Dividend yield", `${stock.dividendYield.toFixed(2)}%`], ["RSI (14)", stock.rsi.toFixed(1)]].map(([label, value]) => <div key={label}><div className="text-[10px] text-muted">{label}</div><div className="mt-1 font-mono text-sm text-slate-200">{value}</div></div>)}
      </div>
    </div>
    <div className="rounded-lg border border-border bg-card p-4"><StockChart stock={stock} /></div>
  </section>;
}

function PageTitle({ view, selection }: { view: TerminalView; selection: { universe: MarketUniverse; category: MarketCategory } }) {
  const titles: Record<TerminalView, [string, string]> = {
    overview: ["Market Overview", "Market breadth, index performance and activity across your selected market."],
    screener: ["Stock Screener", "Filter stocks in your selected Indian or global market universe."],
    watchlist: ["Watchlists", "Track market-specific saved symbols with clearly labeled data sources."],
    heatmap: ["Market Heatmap", "Explore sector performance by synthetic or configured-provider capitalization."],
    technical: ["Technical Analysis", "Price history, overlays, momentum and volume-weighted indicators."],
    portfolio: ["Portfolio", "A workspace for organizing assets. Portfolio transaction accounting is not enabled."],
    settings: ["Settings", "Configure your account, market data and terminal preferences."],
  };
  return <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-lg font-semibold tracking-tight text-slate-100">{titles[view][0]}</h1><p className="mt-1 text-xs text-muted">{titles[view][1]}</p></div><div className="hidden items-center gap-2 text-[10px] text-muted md:flex"><span className="rounded border border-border bg-card px-2 py-1">{marketTitle(selection.universe).toUpperCase()}</span><span>·</span><span>{selection.category === "india" ? "INR / NATIVE" : "NATIVE CURRENCY"}</span></div></div>;
}

function MarketControls() {
  const selection = useMarketStore((state) => state.marketSelection);
  const setSelection = useMarketStore((state) => state.setMarketSelection);
  const setProfile = useMarketStore((state) => state.setCustomerProfile);
  const dataConfigured = useMarketStore((state) => state.marketDataConfigured);
  const dataError = useMarketStore((state) => state.marketDataError);
  const profile = useMarketStore((state) => state.customerProfile);
  const watchlists = useUserDataStore((state) => state.watchlists);
  const setActiveWatchlist = useUserDataStore((state) => state.setActiveWatchlist);
  const createWatchlist = useUserDataStore((state) => state.createWatchlist);
  const universes = MARKET_UNIVERSES.filter((item) => item.category === selection.category);
  const exchanges = selection.category === "india" ? ["ALL", "NSE", "BSE"] : ["ALL", "NYSE", "NASDAQ", "LSE", "TSE", "XETRA"];
  const countries: Array<[string, string]> = selection.category === "india"
    ? [["IN", "India"]]
    : [["ALL", "All global countries"], ["US", "United States"], ["GB", "United Kingdom"], ["JP", "Japan"], ["DE", "Germany"]];

  useEffect(() => {
    const activeMarketList = watchlists.find((item) => item.market === selection.category);
    if (activeMarketList && watchlists.find((item) => item.id === useUserDataStore.getState().activeWatchlistId)?.market !== selection.category) {
      setActiveWatchlist(activeMarketList.id);
    } else if (!activeMarketList) {
      createWatchlist(selection.category === "india" ? "India Watchlist" : "Global Watchlist", selection.category);
    }
  }, [createWatchlist, selection.category, setActiveWatchlist, watchlists]);

  const chooseMarket = (category: MarketCategory) => {
    const next = selectionForUniverse(category);
    setSelection(next);
    setProfile({ preferredMarket: category, preferredCurrency: category === "india" ? "INR" : "USD", country: category === "india" ? "IN" : "US" });
    const list = watchlists.find((item) => item.market === category);
    if (list) setActiveWatchlist(list.id);
    else createWatchlist(category === "india" ? "India Watchlist" : "Global Watchlist", category);
  };
  const selectUniverse = (universe: MarketUniverse) => {
    const next = selectionForUniverse(universe);
    if (next.category !== selection.category) chooseMarket(next.category);
    else setSelection({ ...selection, universe, exchange: next.exchange === "ALL" ? selection.exchange : next.exchange, country: next.country === "ALL" ? selection.country : next.country });
  };

  return <section className="mb-4 rounded-lg border border-border bg-card px-3 py-3">
    <div className="flex flex-wrap items-end gap-2">
      <label className="space-y-1"><span className="block text-[9px] font-semibold tracking-wider text-muted">MARKET</span><select aria-label="Market category" value={selection.category} onChange={(event) => chooseMarket(event.target.value as MarketCategory)} className="h-8 rounded border border-border bg-surface px-2 text-xs"><option value="india">Indian market</option><option value="global">Global market</option></select></label>
      <label className="space-y-1"><span className="block text-[9px] font-semibold tracking-wider text-muted">UNIVERSE</span><select aria-label="Market universe" value={selection.universe} onChange={(event) => selectUniverse(event.target.value as MarketUniverse)} className="h-8 min-w-36 rounded border border-border bg-surface px-2 text-xs">{universes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
      <label className="space-y-1"><span className="block text-[9px] font-semibold tracking-wider text-muted">EXCHANGE</span><select aria-label="Exchange" value={selection.exchange} onChange={(event) => setSelection({ ...selection, exchange: event.target.value })} className="h-8 rounded border border-border bg-surface px-2 text-xs">{exchanges.map((exchange) => <option key={exchange} value={exchange}>{exchange === "ALL" ? "All exchanges" : exchange}</option>)}</select></label>
      <label className="space-y-1"><span className="block text-[9px] font-semibold tracking-wider text-muted">COUNTRY</span><select aria-label="Country" value={selection.country} onChange={(event) => { setSelection({ ...selection, country: event.target.value }); if (event.target.value !== "ALL") setProfile({ country: event.target.value }); }} className="h-8 rounded border border-border bg-surface px-2 text-xs">{countries.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label>
      <div className="ml-auto flex items-center gap-2 pb-0.5">
        <label className="space-y-1"><span className="block text-[9px] font-semibold tracking-wider text-muted">PREFERRED CURRENCY</span><select aria-label="Preferred currency" value={profile.preferredCurrency} onChange={(event) => setProfile({ preferredCurrency: event.target.value as Stock["currency"] })} className="h-8 rounded border border-border bg-surface px-2 text-xs">{["INR", "USD", "GBP", "JPY", "EUR"].map((currency) => <option key={currency} value={currency}>{currency}</option>)}</select></label>
        <span className={`mb-0.5 rounded border px-2 py-1 text-[9px] font-medium ${dataConfigured ? "border-blue-400/25 bg-blue-400/5 text-blue-300" : "border-amber-400/20 bg-amber-400/5 text-amber-200"}`}>{dataConfigured ? "CONFIGURED PROVIDER · ~30s" : "SYNTHETIC DATA"}</span>
      </div>
    </div>
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
      <p className="text-[10px] text-muted">Quotes display in each listing&apos;s native currency. Currency preference is saved; no FX conversion is applied.</p>
      {dataError && <p role="status" className="text-[10px] text-negative">Market API: {dataError} · Showing the last loaded data.</p>}
    </div>
  </section>;
}

function SettingsView() {
  const { configured, user, syncError } = useAuth();
  const marketDataConfigured = useMarketStore((state) => state.marketDataConfigured);
  const frequency = useMarketStore((state) => state.updateFrequencyMs);
  const setFrequency = useMarketStore((state) => state.setUpdateFrequency);
  const options = [
    { value: 500, label: "500 ms · Fast" },
    { value: 1000, label: "1 second · Active" },
    { value: 1600, label: "1.6 seconds · Default" },
    { value: 5000, label: "5 seconds · Low activity" },
  ];
  return <section className="fade-in max-w-3xl space-y-4">
    <div className="rounded-lg border border-border bg-card p-4">
      <h2 className="text-sm font-semibold">Market data source</h2>
      <p className="mt-1 text-xs leading-relaxed text-muted">{marketDataConfigured ? "Quotes are loaded from your server-configured provider. Check provider terms and timestamps; this is not an exchange connection unless the provider explicitly confirms it." : "The default feed is a local synthetic simulator. It is not connected to an exchange and must not be used for investment or trading decisions."}</p>
      <label className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <span><span className="block text-xs font-medium text-slate-200">Price update frequency</span><span className="mt-1 block text-[10px] text-muted">{marketDataConfigured ? "Used by a configured WebSocket provider; HTTP market API refreshes every 30 seconds." : "Updates a rotating subscription of up to 48 synthetic stocks."}</span></span>
        <select value={frequency} onChange={(event) => setFrequency(Number(event.target.value))} className="rounded border border-border bg-surface px-3 py-2 text-xs text-slate-200">{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
      </label>
      {process.env.NEXT_PUBLIC_MARKET_WS_URL && <div className="mt-4 rounded border border-border bg-surface p-3 text-[11px] leading-relaxed text-muted">Configured WebSocket endpoint is enabled. Incoming messages must be a JSON array of <code className="text-accent">{"{ symbol, price }"}</code> records; verify its data rights and authenticity before connecting.</div>}
    </div>
    <div className="rounded-lg border border-border bg-card p-4">
      <h2 className="text-sm font-semibold">Account &amp; data methodology</h2>
      <ul className="mt-3 space-y-2 text-xs leading-relaxed text-muted">
        <li>• {configured ? `Signed in as ${user?.email || "authenticated user"}.` : "Authentication is not configured; no customer account data is synced."}</li>
        <li>• {marketDataConfigured ? "Quotes are supplied by the configured server-side market API." : "6,000 deterministic synthetic equity records with generated OHLCV history."}</li>
        <li>• Familiar ticker labels are used for navigation; synthetic fallback values and generated history are fictional, while provider records depend on the configured source.</li>
        <li>• {configured ? "Profile, watchlists, filters and preferences sync to your Supabase account; browser storage is separately scoped per user." : "Watchlists and screener presets are saved in this browser only."}</li>
        <li>• No brokerage execution is provided; provider availability and data rights must be configured by the operator.</li>
      </ul>
      {syncError && <p role="alert" className="mt-3 rounded border border-negative/30 bg-negative/5 p-2 text-xs text-negative">Account sync: {syncError}</p>}
    </div>
  </section>;
}

export function TradingTerminal() {
  useMarketFeed();
  useMarketUniverse();
  const allStocks = useMarketStore((state) => state.stocks);
  const marketSelection = useMarketStore((state) => state.marketSelection);
  const stocks = useMemo(() => filterMarketStocks(allStocks, marketSelection), [allStocks, marketSelection]);
  const view = useMarketStore((state) => state.view);
  const setView = useMarketStore((state) => state.setView);
  const status = useMarketStore((state) => state.status);
  const providerQuotes = useMarketStore((state) => state.marketDataConfigured);
  const updateFrequencyMs = useMarketStore((state) => state.updateFrequencyMs);
  const watchlistCount = useUserDataStore((state) =>
    state.watchlists.find((list) => list.id === state.activeWatchlistId)?.symbols.length ?? 0,
  );
  const selectedStockId = useMarketStore((state) => state.selectedStockId);
  const selectedStock = stocks.find((stock) => stock.id === selectedStockId) ?? stocks[0];
  const { user, configured: authConfigured } = useAuth();
  const [search, setSearch] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const deferredSearch = useDebounce(search, 150);
  const searchedStocks = useMemo(() => applyStockSearch(stocks, deferredSearch), [deferredSearch, stocks]);
  const suggestions = search.trim() ? searchedStocks.slice(0, 6) : [];

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document.querySelector<HTMLInputElement>("#global-search")?.focus();
      }
      if (event.key === "Escape") setSearch("");
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  const setCurrentView = (next: TerminalView) => {
    setView(next);
    setMobileMenu(false);
  };

  const logout = async () => {
    setLogoutError(null);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        const result = await response.json() as { error?: string };
        throw new Error(result.error || "Unable to sign out.");
      }
      window.dispatchEvent(new Event("nexus-auth-change"));
      window.location.assign("/login");
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "Unable to sign out.");
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-slate-100">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[224px] flex-col border-r border-border bg-[#0B111B] lg:flex">
        <div className="flex h-[68px] items-center gap-3 border-b border-border px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-accent text-[#06130f]"><Activity size={18} strokeWidth={2.6} /></div>
          <div><div className="text-[13px] font-bold tracking-[0.14em] text-slate-100">NEXUS</div><div className="text-[9px] font-medium tracking-[0.2em] text-muted">MARKET INTELLIGENCE</div></div>
        </div>
        <div className="px-3 pt-5">
          <div className="mb-2 px-2 text-[9px] font-semibold tracking-[0.16em] text-slate-600">WORKSPACE</div>
          <nav className="space-y-1">
            {navItems.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setCurrentView(id)} className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-xs transition-colors ${view === id ? "bg-[#182536] font-medium text-accent" : "text-slate-400 hover:bg-surface hover:text-slate-100"}`}><Icon size={15} />{label}{id === "watchlist" && <span className="ml-auto rounded bg-surface px-1.5 py-0.5 text-[9px] text-muted">{watchlistCount}</span>}</button>)}
          </nav>
        </div>
        <div className="mt-auto space-y-1 px-3 pb-4">
          <button onClick={() => setCurrentView("settings")} className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-xs ${view === "settings" ? "bg-[#182536] text-accent" : "text-slate-400 hover:bg-surface hover:text-slate-100"}`}><Settings size={15} /> Settings</button>
          <button onClick={() => setCurrentView("settings")} className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-xs text-slate-400 hover:bg-surface hover:text-slate-100"><CircleHelp size={15} /> Help center</button>
          <div className="mt-3 rounded-md border border-border bg-surface p-3">
            <div className="flex items-center gap-2 text-[10px] font-medium text-accent"><ShieldCheck size={13} /> {providerQuotes ? "Provider data" : "Simulation mode"}</div>
            <p className="mt-1.5 text-[10px] leading-relaxed text-muted">{providerQuotes ? "Data is supplied by the configured provider; verify its source and timestamps." : "Prices and company data are synthetic. Not for investment decisions."}</p>
          </div>
          <div className="flex items-center gap-2 border-t border-border px-2 pt-4">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1d3042] text-[10px] font-semibold text-accent">AD</div><div><div className="text-[11px] font-medium text-slate-200">Analyst desk</div><div className="text-[9px] text-muted">Personal workspace</div></div><MoreHorizontal size={15} className="ml-auto text-muted" />
          </div>
        </div>
      </aside>

      <div className="lg:pl-[224px]">
        <header className="sticky top-0 z-20 flex h-[68px] items-center gap-3 border-b border-border bg-[#0B111B]/95 px-3 backdrop-blur md:px-6">
          <button aria-label="Open menu" onClick={() => setMobileMenu(!mobileMenu)} className="rounded p-2 text-muted hover:bg-surface lg:hidden"><Menu size={18} /></button>
          <div className="relative max-w-[500px] flex-1">
            <Search size={15} className="absolute left-3 top-2.5 text-muted" />
            <input id="global-search" value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && suggestions[0]) { useMarketStore.getState().setSelectedStock(suggestions[0].id); setView("technical"); } }} placeholder="Search symbol, company or sector…" className="h-9 w-full rounded-md border border-border bg-[#0E1420] pl-9 pr-16 text-xs text-slate-200 outline-none placeholder:text-slate-600 focus:border-accent/40" />
            {search && <button aria-label="Clear search" onClick={() => setSearch("")} className="absolute right-10 top-2 rounded p-0.5 text-muted hover:text-slate-100"><X size={13} /></button>}
            <span className="absolute right-2 top-2 hidden items-center gap-1 rounded border border-border px-1.5 py-0.5 text-[9px] text-slate-600 sm:flex"><Command size={10} /> K</span>
            {suggestions.length > 0 && <div className="absolute left-0 right-0 top-11 z-40 overflow-hidden rounded-md border border-border bg-surface shadow-xl">{suggestions.map((stock) => <button key={stock.id} onClick={() => { useMarketStore.getState().setSelectedStock(stock.id); setView("technical"); setSearch(""); }} className="flex w-full items-center justify-between px-3 py-2.5 text-left hover:bg-card"><span><span className="text-xs font-semibold text-slate-100">{stock.symbol}</span><span className="ml-2 text-[11px] text-muted">{stock.name}</span></span><span className="font-mono text-xs text-slate-300">{formatStockPrice(stock.price, stock.currency)}</span></button>)}</div>}
          </div>
          <div className="ml-auto hidden items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-2 sm:flex"><span className={`relative h-1.5 w-1.5 rounded-full ${providerQuotes ? "bg-blue-400" : "bg-positive"}`} /> <span className="text-[10px] text-slate-300">{providerQuotes ? "Provider quotes" : "Market sim"}</span><span className="text-[9px] text-muted">{providerQuotes ? "API POLL" : "RUNNING"}</span></div>
          <div title={status === "connected" ? "Configured provider WebSocket connected" : status === "simulated-connected" ? "Local synthetic WebSocket connected" : providerQuotes ? "Configured provider quotes refresh periodically" : "Local synthetic feed"} className="hidden items-center gap-1.5 rounded-md border border-accent/20 bg-accent/5 px-2 py-2 text-[9px] font-medium text-accent sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-accent" />{status === "connected" ? "PROVIDER WS" : status === "simulated-connected" ? "SIMULATED WS" : status === "connecting" || status === "reconnecting" ? "CONNECTING" : providerQuotes ? "API POLL" : "SIMULATED FEED"}</div>
          <div className="relative">
            <button aria-label="Notifications" onClick={() => setNotificationsOpen(!notificationsOpen)} className="relative rounded-md p-2 text-muted hover:bg-surface hover:text-slate-100"><Bell size={16} /><span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-accent" /></button>
            {notificationsOpen && <div className="absolute right-0 top-11 z-40 w-64 rounded-md border border-border bg-surface p-3 shadow-xl"><div className="text-xs font-semibold">Market notifications</div><p className="mt-2 text-[11px] leading-relaxed text-muted">{providerQuotes ? "Quotes are from the configured provider; NEXUS does not independently verify their exchange source or latency." : "You are viewing generated synthetic prices. No exchange connection is active."}</p></div>}
          </div>
          <div className="hidden h-7 w-px bg-border sm:block" />
          <div className="hidden items-center gap-2 text-left sm:flex"><div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1c3041] text-[9px] font-semibold text-accent">{user?.fullName.slice(0, 2).toUpperCase() || "AD"}</div><span className="max-w-32 truncate text-[10px] text-slate-300">{user?.fullName || (authConfigured ? "Guest" : "Local terminal")}</span>{user && <button onClick={() => void logout()} className="rounded border border-border px-2 py-1 text-[10px] text-muted hover:text-slate-100"><LogOut size={12} className="inline" /> Logout</button>}</div>
        </header>
        {mobileMenu && <nav className="absolute inset-x-0 top-[68px] z-30 grid grid-cols-2 gap-1 border-b border-border bg-[#0B111B] p-3 lg:hidden">{navItems.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setCurrentView(id)} className={`flex items-center gap-2 rounded p-3 text-xs ${view === id ? "bg-[#182536] text-accent" : "text-slate-300"}`}><Icon size={14} />{label}</button>)}{user && <button onClick={() => void logout()} className="flex items-center gap-2 rounded p-3 text-left text-xs text-slate-300"><LogOut size={14} /> Log out</button>}</nav>}
        <main className="mx-auto max-w-[1600px] px-3 py-5 md:px-6 md:py-6">
          {logoutError && <p role="alert" className="mb-3 rounded border border-negative/30 bg-negative/5 px-3 py-2 text-xs text-negative">{logoutError}</p>}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div><div className="text-[9px] font-semibold tracking-[0.17em] text-accent">NEXUS / MARKET DESK</div></div>
            <div className="flex items-center gap-2 text-[10px] text-muted"><span className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-2 py-1"><Activity size={11} className="text-accent" />{providerQuotes ? "Provider quotes · HTTP refresh ~30s" : `Simulation updates every ${updateFrequencyMs >= 1000 ? `${(updateFrequencyMs / 1000).toFixed(1)}s` : `${updateFrequencyMs}ms`}`}</span><span className="hidden rounded border border-border bg-card px-2 py-1 md:inline">Universe · {stocks.length.toLocaleString()}</span></div>
          </div>
          <MarketControls />
          <PageTitle view={view} selection={marketSelection} />
          {view === "overview" && <MarketOverview stocks={stocks} allStocks={allStocks} searchedStocks={search ? searchedStocks : stocks} category={marketSelection.category} />}
          {view === "screener" && <ScreenerView stocks={stocks} searchValue={search} />}
          {view === "watchlist" && <WatchlistView stocks={allStocks} />}
          {view === "heatmap" && <HeatmapView stocks={stocks} />}
          {view === "technical" && selectedStock && <StockDetail stock={selectedStock} />}
          {view === "portfolio" && <div className="terminal-grid flex min-h-80 flex-col items-center justify-center rounded-lg border border-border bg-card text-center"><div className="rounded-full border border-border bg-surface p-3 text-muted"><Gauge size={20} /></div><h2 className="mt-3 text-sm font-semibold">Portfolio workspace</h2><p className="mt-1 max-w-md text-xs leading-relaxed text-muted">Portfolio accounting is not enabled. Use watchlists to monitor selected stocks; synthetic market data is not suitable for trading or investment decisions.</p><button onClick={() => setCurrentView("watchlist")} className="mt-4 rounded border border-border px-3 py-2 text-xs text-accent hover:bg-surface">Open watchlists</button></div>}
          {view === "settings" && <SettingsView />}
          <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-[10px] text-muted"><span className="inline-flex items-center gap-1.5"><ShieldCheck size={12} className="text-accent" />{providerQuotes ? "Configured provider data; source and latency are not independently verified." : "Synthetic market data for demonstration only. Not live exchange data."}</span><span className="inline-flex items-center gap-1"><Crosshair size={11} /> NEXUS STOCKS · Local terminal <span className="mx-1">·</span> v1.0</span></footer>
        </main>
      </div>
    </div>
  );
}
