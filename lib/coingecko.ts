import type { CoinGeckoCandle } from "@/lib/ohlc";

export async function fetchMarketPrices(
  coinId: string,
  days: string
): Promise<[number, number][]> {
  const url = `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(
    coinId
  )}/market_chart?vs_currency=usd&days=${encodeURIComponent(days)}`;

  const upstream = await fetch(url, {
    headers: { accept: "application/json" },
    next: { revalidate: 120 },
  });

  if (!upstream.ok) {
    throw new Error("Fiyat verisi alınamadı");
  }

  const data = (await upstream.json()) as { prices?: [number, number][] };
  return data.prices ?? [];
}

/** Günlük (veya CoinGecko aralığına göre) OHLC mumları — gerçek piyasa verisi */
export async function fetchOhlc(
  coinId: string,
  days: string
): Promise<CoinGeckoCandle[]> {
  const url = `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(
    coinId
  )}/ohlc?vs_currency=usd&days=${encodeURIComponent(days)}`;

  const upstream = await fetch(url, {
    headers: { accept: "application/json" },
    next: { revalidate: 120 },
  });

  if (!upstream.ok) {
    throw new Error("OHLC verisi alınamadı");
  }

  const data = (await upstream.json()) as CoinGeckoCandle[];
  return Array.isArray(data) ? data : [];
}
