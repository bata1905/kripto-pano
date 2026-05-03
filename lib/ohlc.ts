/** CoinGecko OHLC: [timestamp_ms, open, high, low, close] */
export type CoinGeckoCandle = [number, number, number, number, number];

export type Candle = {
  timeMs: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

export function parseOhlc(rows: CoinGeckoCandle[]): Candle[] {
  return rows.map(([timeMs, open, high, low, close]) => ({
    timeMs,
    open,
    high,
    low,
    close,
  }));
}
