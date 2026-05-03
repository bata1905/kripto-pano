import type { Candle } from "@/lib/ohlc";

export type GunlukOhlcvBar = {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  /** CoinGecko market_chart hacmi (USD); gün eşleşmezse null */
  volume: number | null;
};

export function utcDateKeyFromMs(timeMs: number): string {
  return new Date(timeMs).toISOString().slice(0, 10);
}

export function volumeByUtcDayFromChart(
  totalVolumes: [number, number][]
): Map<string, number> {
  const m = new Map<string, number>();
  for (const [ts, v] of totalVolumes) {
    if (typeof v !== "number" || !Number.isFinite(v)) continue;
    m.set(utcDateKeyFromMs(ts), v);
  }
  return m;
}

export function candlesToOhlcvBars(
  candles: Candle[],
  volumeByUtcDay: Map<string, number>
): GunlukOhlcvBar[] {
  return candles.map((c) => {
    const date = utcDateKeyFromMs(c.timeMs);
    return {
      date,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      volume: volumeByUtcDay.get(date) ?? null,
    };
  });
}
