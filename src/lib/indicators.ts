import type { BandPoint, Candle, OhlcPoint } from "@/types/stock";

function requirePeriod(period: number): void {
  if (!Number.isInteger(period) || period <= 0) throw new RangeError("Period must be a positive integer.");
}

export function sma(candles: readonly Candle[], period: number): OhlcPoint[] {
  requirePeriod(period);
  const result: OhlcPoint[] = [];
  for (let index = period - 1; index < candles.length; index += 1) {
    const window = candles.slice(index - period + 1, index + 1);
    result.push({ time: candles[index].time, value: window.reduce((sum, item) => sum + item.close, 0) / period });
  }
  return result;
}

export function ema(candles: readonly Candle[], period: number): OhlcPoint[] {
  requirePeriod(period);
  if (candles.length < period) return [];
  const result: OhlcPoint[] = [];
  let value = candles.slice(0, period).reduce((sum, candle) => sum + candle.close, 0) / period;
  result.push({ time: candles[period - 1].time, value });
  const multiplier = 2 / (period + 1);
  for (let index = period; index < candles.length; index += 1) {
    value = (candles[index].close - value) * multiplier + value;
    result.push({ time: candles[index].time, value });
  }
  return result;
}

export function bollingerBands(candles: readonly Candle[], period = 20, deviation = 2): BandPoint[] {
  requirePeriod(period);
  if (deviation < 0) throw new RangeError("Deviation must be non-negative.");
  const result: BandPoint[] = [];
  for (let index = period - 1; index < candles.length; index += 1) {
    const values = candles.slice(index - period + 1, index + 1).map((candle) => candle.close);
    const middle = values.reduce((sum, value) => sum + value, 0) / period;
    const variance = values.reduce((sum, value) => sum + (value - middle) ** 2, 0) / period;
    const spread = Math.sqrt(variance) * deviation;
    result.push({ time: candles[index].time, middle, upper: middle + spread, lower: middle - spread });
  }
  return result;
}

export function vwap(candles: readonly Candle[]): OhlcPoint[] {
  let cumulativePriceVolume = 0;
  let cumulativeVolume = 0;
  return candles.map((candle) => {
    const typicalPrice = (candle.high + candle.low + candle.close) / 3;
    cumulativePriceVolume += typicalPrice * candle.volume;
    cumulativeVolume += candle.volume;
    return { time: candle.time, value: cumulativeVolume ? cumulativePriceVolume / cumulativeVolume : typicalPrice };
  });
}

export function rsi(candles: readonly Candle[], period = 14): OhlcPoint[] {
  requirePeriod(period);
  if (candles.length <= period) return [];
  let gains = 0;
  let losses = 0;
  for (let index = 1; index <= period; index += 1) {
    const change = candles[index].close - candles[index - 1].close;
    gains += Math.max(change, 0);
    losses += Math.max(-change, 0);
  }
  let averageGain = gains / period;
  let averageLoss = losses / period;
  const valueFor = () => averageLoss === 0
    ? averageGain === 0 ? 50 : 100
    : 100 - 100 / (1 + averageGain / averageLoss);
  const result: OhlcPoint[] = [{ time: candles[period].time, value: valueFor() }];
  for (let index = period + 1; index < candles.length; index += 1) {
    const change = candles[index].close - candles[index - 1].close;
    averageGain = (averageGain * (period - 1) + Math.max(change, 0)) / period;
    averageLoss = (averageLoss * (period - 1) + Math.max(-change, 0)) / period;
    result.push({ time: candles[index].time, value: valueFor() });
  }
  return result;
}

export function macd(candles: readonly Candle[], fast = 12, slow = 26, signalPeriod = 9) {
  requirePeriod(fast);
  requirePeriod(slow);
  requirePeriod(signalPeriod);
  if (fast >= slow) throw new RangeError("Fast period must be lower than slow period.");
  const fastEma = ema(candles, fast);
  const slowEma = ema(candles, slow);
  const slowStart = slow - fast;
  const line = slowEma.map((point, index) => ({
    time: point.time,
    value: fastEma[index + slowStart].value - point.value,
  }));
  const signalInput: Candle[] = line.map((point) => ({
    time: point.time, open: point.value, high: point.value, low: point.value, close: point.value, volume: 0,
  }));
  const signal = ema(signalInput, signalPeriod);
  const histogram = signal.map((point, index) => ({
    time: point.time,
    value: line[index + signalPeriod - 1].value - point.value,
  }));
  return { line, signal, histogram };
}
