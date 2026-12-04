"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ColorType,
  createChart,
  type IChartApi,
  type UTCTimestamp,
} from "lightweight-charts";
import { BarChart3, ChevronDown, Crosshair, Maximize2 } from "lucide-react";
import { bollingerBands, ema, macd, rsi, sma, vwap } from "@/lib/indicators";
import { useMarketStore } from "@/store/market-store";
import { formatStockPrice } from "@/lib/markets";
import type { Candle, ChartIndicator, Stock } from "@/types/stock";

const periods = ["1M", "3M", "MAX"] as const;
const periodDays: Record<(typeof periods)[number], number> = { "1M": 30, "3M": 90, MAX: 90 };
const intervals = ["1D", "1W", "1M"] as const;
const indicatorNames: ChartIndicator[] = ["SMA", "EMA", "BB", "VWAP", "RSI", "MACD"];

const chartOptions = (height: number) => ({
  height,
  layout: {
    background: { type: ColorType.Solid, color: "#111927" },
    textColor: "#8492A6",
    fontFamily: "Inter, system-ui, sans-serif",
    fontSize: 10,
  },
  grid: {
    vertLines: { color: "#202B3B", style: 1 },
    horzLines: { color: "#202B3B", style: 1 },
  },
  crosshair: {
    vertLine: { color: "#52647b", width: 1 as const, style: 2 as const, labelBackgroundColor: "#263449" },
    horzLine: { color: "#52647b", width: 1 as const, style: 2 as const, labelBackgroundColor: "#263449" },
  },
  rightPriceScale: { borderColor: "#202B3B" },
  timeScale: { borderColor: "#202B3B", timeVisible: false, secondsVisible: false },
});

function chartCandle(candle: Candle) {
  return {
    time: candle.time as UTCTimestamp,
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close,
  };
}

function lineData(points: Array<{ time: number; value: number }>) {
  return points.map((point) => ({ time: point.time as UTCTimestamp, value: point.value }));
}

function aggregateCandles(candles: readonly Candle[], interval: (typeof intervals)[number]): Candle[] {
  if (interval === "1D") return [...candles];
  const grouped = new Map<string, Candle>();
  for (const candle of candles) {
    const date = new Date(candle.time * 1000);
    const key = interval === "1W"
      ? `week-${Math.floor(candle.time / 604_800)}`
      : `month-${date.getUTCFullYear()}-${date.getUTCMonth()}`;
    const existing = grouped.get(key);
    if (!existing) grouped.set(key, { ...candle });
    else {
      existing.high = Math.max(existing.high, candle.high);
      existing.low = Math.min(existing.low, candle.low);
      existing.close = candle.close;
      existing.volume += candle.volume;
    }
  }
  return [...grouped.values()];
}

export function StockChart({ stock, compact = false }: { stock: Stock; compact?: boolean }) {
  const mainElement = useRef<HTMLDivElement>(null);
  const rsiElement = useRef<HTMLDivElement>(null);
  const macdElement = useRef<HTMLDivElement>(null);
  const settings = useMarketStore((state) => state.chartSettings);
  const setChartSettings = useMarketStore((state) => state.setChartSettings);
  const { range, interval, indicators: active, showPanels } = settings;
  const [hoverPrice, setHoverPrice] = useState(stock.price);
  const [hoverDate, setHoverDate] = useState("");
  const stockPriceRef = useRef(stock.price);
  stockPriceRef.current = stock.price;

  const candles = useMemo(
    () => aggregateCandles(stock.candles.slice(-periodDays[range]), interval),
    [interval, range, stock.candles],
  );
  const smaPoints = useMemo(() => sma(candles, 20), [candles]);
  const emaPoints = useMemo(() => ema(candles, 20), [candles]);
  const bands = useMemo(() => bollingerBands(candles, 20, 2), [candles]);
  const vwapPoints = useMemo(() => vwap(candles), [candles]);
  const rsiPoints = useMemo(() => rsi(candles, 14), [candles]);
  const macdPoints = useMemo(() => macd(candles), [candles]);

  useEffect(() => {
    const mainNode = mainElement.current;
    if (!mainNode || !candles.length) return;
    const main = createChart(mainNode, chartOptions(compact ? 230 : 290));
    const candleSeries = main.addCandlestickSeries({
      upColor: "#16C784",
      downColor: "#EA3943",
      borderUpColor: "#16C784",
      borderDownColor: "#EA3943",
      wickUpColor: "#16C784",
      wickDownColor: "#EA3943",
    });
    candleSeries.setData(candles.map(chartCandle));
    const volumeSeries = main.addHistogramSeries({
      priceScaleId: "volume",
      priceFormat: { type: "volume" },
      lastValueVisible: false,
      priceLineVisible: false,
    });
    volumeSeries.setData(candles.map((candle) => ({
      time: candle.time as UTCTimestamp,
      value: candle.volume,
      color: candle.close >= candle.open ? "rgba(22,199,132,.35)" : "rgba(234,57,67,.35)",
    })));
    main.priceScale("volume").applyOptions({ scaleMargins: { top: 0.82, bottom: 0 }, visible: false });
    if (active.includes("SMA")) {
      const series = main.addLineSeries({ color: "#F6B84A", lineWidth: 1, title: "SMA 20", lastValueVisible: false, priceLineVisible: false });
      series.setData(lineData(smaPoints));
    }
    if (active.includes("EMA")) {
      const series = main.addLineSeries({ color: "#4F9BFF", lineWidth: 1, title: "EMA 20", lastValueVisible: false, priceLineVisible: false });
      series.setData(lineData(emaPoints));
    }
    if (active.includes("VWAP")) {
      const series = main.addLineSeries({ color: "#B084F5", lineWidth: 1, title: "VWAP", lastValueVisible: false, priceLineVisible: false });
      series.setData(lineData(vwapPoints));
    }
    if (active.includes("BB")) {
      for (const [key, color] of [["upper", "#718096"], ["middle", "#52647B"], ["lower", "#718096"]] as const) {
        const series = main.addLineSeries({ color, lineWidth: 1, lineStyle: 2, title: key === "middle" ? "BB 20" : "", lastValueVisible: false, priceLineVisible: false });
        series.setData(bands.map((band) => ({ time: band.time as UTCTimestamp, value: band[key] })));
      }
    }

    let rsiChart: IChartApi | null = null;
    let macdChart: IChartApi | null = null;
    if (!compact && showPanels && active.includes("RSI") && rsiElement.current) {
      rsiChart = createChart(rsiElement.current, chartOptions(105));
      const series = rsiChart.addLineSeries({ color: "#B084F5", lineWidth: 1, title: "RSI 14", priceLineVisible: false });
      series.setData(lineData(rsiPoints));
      series.createPriceLine({ price: 70, color: "#EA3943", lineWidth: 1, lineStyle: 2, axisLabelVisible: false, title: "70" });
      series.createPriceLine({ price: 30, color: "#16C784", lineWidth: 1, lineStyle: 2, axisLabelVisible: false, title: "30" });
      rsiChart.timeScale().fitContent();
    }
    if (!compact && showPanels && active.includes("MACD") && macdElement.current) {
      macdChart = createChart(macdElement.current, chartOptions(105));
      const line = macdChart.addLineSeries({ color: "#4F9BFF", lineWidth: 1, title: "MACD" });
      line.setData(lineData(macdPoints.line));
      const signal = macdChart.addLineSeries({ color: "#F6B84A", lineWidth: 1, title: "Signal" });
      signal.setData(lineData(macdPoints.signal));
      const histogram = macdChart.addHistogramSeries({ priceLineVisible: false, lastValueVisible: false, base: 0 });
      histogram.setData(macdPoints.histogram.map((point) => ({
        time: point.time as UTCTimestamp,
        value: point.value,
        color: point.value >= 0 ? "rgba(22,199,132,.65)" : "rgba(234,57,67,.65)",
      })));
      macdChart.timeScale().fitContent();
    }

    main.timeScale().fitContent();
    const unsubscribe = (param: Parameters<typeof main.subscribeCrosshairMove>[0] extends (arg: infer P) => void ? P : never) => {
      if (!param.time) {
        setHoverPrice(stockPriceRef.current);
        setHoverDate("");
        return;
      }
      const value = param.seriesData.get(candleSeries);
      if (value && "close" in value) setHoverPrice(value.close);
      setHoverDate(new Date(Number(param.time) * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }));
    };
    main.subscribeCrosshairMove(unsubscribe);

    const resizeObserver = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (width) {
        main.applyOptions({ width });
        rsiChart?.applyOptions({ width });
        macdChart?.applyOptions({ width });
      }
    });
    resizeObserver.observe(mainNode);
    return () => {
      resizeObserver.disconnect();
      main.unsubscribeCrosshairMove(unsubscribe);
      main.remove();
      rsiChart?.remove();
      macdChart?.remove();
    };
  }, [active, bands, candles, compact, emaPoints, macdPoints, rsiPoints, showPanels, smaPoints, vwapPoints]);

  return (
    <div className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-slate-100">{stock.symbol}</span>
            <span className="text-xs text-muted">{stock.name}</span>
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono">
            <span className="text-lg font-semibold text-slate-100">{formatStockPrice(hoverPrice, stock.currency)}</span>
            <span className={`text-xs ${stock.changePercent >= 0 ? "text-positive" : "text-negative"}`}>
              {stock.changePercent >= 0 ? "+" : ""}{stock.changePercent.toFixed(2)}%
            </span>
            {hoverDate && <span className="text-[10px] text-muted">{hoverDate}</span>}
          </div>
        </div>
        <div className="flex items-center gap-1">
          {!compact && <button title="Toggle indicator panels" onClick={() => setChartSettings({ showPanels: !showPanels })} className={`rounded p-2 ${showPanels ? "text-accent" : "text-muted"} hover:bg-surface`}><BarChart3 size={15} /></button>}
          <button title="Cycle chart range" onClick={() => setChartSettings({ range: range === "1M" ? "3M" : range === "3M" ? "MAX" : "1M" })} className="rounded p-2 text-muted hover:bg-surface"><Maximize2 size={14} /></button>
          <span className="ml-1 inline-flex items-center gap-1 text-[10px] text-muted"><Crosshair size={12} /> Crosshair</span>
        </div>
      </div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded bg-surface p-1">
          {periods.map((item) => <button key={item} onClick={() => setChartSettings({ range: item })} className={`rounded px-2.5 py-1 text-[10px] font-medium ${range === item ? "bg-[#233247] text-slate-100" : "text-muted hover:text-slate-200"}`}>{item}</button>)}
        </div>
        <div className="flex items-center gap-1 rounded bg-surface p-1" title="Bar interval">
          {intervals.map((item) => <button key={item} onClick={() => setChartSettings({ interval: item })} className={`rounded px-2 py-1 text-[10px] font-medium ${interval === item ? "bg-[#233247] text-slate-100" : "text-muted hover:text-slate-200"}`}>{item}</button>)}
        </div>
        <div className="flex items-center gap-1">
          {indicatorNames.map((name) => {
            const enabled = active.includes(name);
            return <button key={name} onClick={() => setChartSettings({ indicators: enabled ? active.filter((value) => value !== name) : [...active, name] })} className={`rounded border px-2 py-1 text-[10px] ${enabled ? "border-accent/30 bg-accent/10 text-accent" : "border-border text-muted hover:text-slate-200"}`}>{name}</button>;
          })}
        </div>
      </div>
      <div ref={mainElement} className="w-full" />
      {!compact && showPanels && active.includes("RSI") && <div className="mt-2 border-t border-border pt-2"><div className="mb-1 text-[10px] text-muted">RSI (14)</div><div ref={rsiElement} className="w-full" /></div>}
      {!compact && showPanels && active.includes("MACD") && <div className="mt-2 border-t border-border pt-2"><div className="mb-1 text-[10px] text-muted">MACD (12, 26, 9)</div><div ref={macdElement} className="w-full" /></div>}
      {compact && <div className="mt-1 flex justify-end text-[10px] text-muted"><ChevronDown size={12} /> Synthetic OHLCV · {interval} bars</div>}
    </div>
  );
}
