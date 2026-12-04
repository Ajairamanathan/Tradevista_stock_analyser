import { describe, expect, it } from "vitest";
import { bollingerBands, ema, macd, rsi, sma, vwap } from "@/lib/indicators";
import type { Candle } from "@/types/stock";

const candles: Candle[] = Array.from({ length: 40 }, (_, index) => {
  const close = index + 10;
  return { time: index + 1, open: close - 0.5, high: close + 1, low: close - 1, close, volume: 100 + index * 10 };
});

describe("technical indicators", () => {
  it("calculates SMA and seeded EMA values", () => {
    expect(sma(candles, 3)[0]).toEqual({ time: 3, value: 11 });
    expect(ema(candles, 3)[0]).toEqual({ time: 3, value: 11 });
    expect(sma(candles, 41)).toEqual([]);
  });

  it("calculates ordered Bollinger bands and volume-weighted averages", () => {
    const bands = bollingerBands(candles, 5);
    expect(bands[0].upper).toBeGreaterThan(bands[0].middle);
    expect(bands[0].lower).toBeLessThan(bands[0].middle);
    const average = vwap(candles);
    expect(average).toHaveLength(candles.length);
    expect(average[0].value).toBeCloseTo((candles[0].high + candles[0].low + candles[0].close) / 3);
  });

  it("bounds RSI and aligns MACD line, signal, and histogram", () => {
    const rsiValues = rsi(candles);
    expect(rsiValues.length).toBe(candles.length - 14);
    expect(rsiValues.every((point) => point.value >= 0 && point.value <= 100)).toBe(true);
    const result = macd(candles);
    expect(result.line.length).toBe(candles.length - 25);
    expect(result.histogram.length).toBe(result.signal.length);
    expect(result.histogram[0].time).toBe(result.signal[0].time);
  });

  it("rejects invalid period settings", () => {
    expect(() => sma(candles, 0)).toThrow(RangeError);
    expect(() => macd(candles, 26, 12)).toThrow(RangeError);
  });
});
