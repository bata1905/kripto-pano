import type { CoinGeckoCandle } from "@/lib/ohlc";

export type TopCoinRow = {
  id: string;
  symbol: string;
  name: string;
  market_cap_rank: number | null;
};

/** Piyasa değerine göre sıralı coin listesi (CoinGecko markets) */
export async function fetchTopCoinsMarkets(
  perPage = 150,
  page = 1
): Promise<TopCoinRow[]> {
  const per = Math.min(Math.max(perPage, 1), 250);
  const pg = Math.max(page, 1);
  const url = new URL("https://api.coingecko.com/api/v3/coins/markets");
  url.searchParams.set("vs_currency", "usd");
  url.searchParams.set("order", "market_cap_desc");
  url.searchParams.set("per_page", String(per));
  url.searchParams.set("page", String(pg));
  url.searchParams.set("sparkline", "false");

  const upstream = await fetch(url.toString(), {
    headers: {
      accept: "application/json",
      "User-Agent": "CryptoPanel/1.0 (Next.js; educational)",
    },
    next: { revalidate: 3600 },
  });

  if (!upstream.ok) {
    throw new Error("Coin listesi alınamadı");
  }

  const raw = (await upstream.json()) as Array<{
    id?: string;
    symbol?: string;
    name?: string;
    market_cap_rank?: number | null;
  }>;

  return raw
    .filter((r) => r.id && r.symbol && r.name)
    .map((r) => ({
      id: r.id as string,
      symbol: String(r.symbol),
      name: String(r.name),
      market_cap_rank:
        typeof r.market_cap_rank === "number" ? r.market_cap_rank : null,
    }));
}

export async function fetchMarketPrices(
  coinId: string,
  days: string
): Promise<[number, number][]> {
  const url = `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(
    coinId
  )}/market_chart?vs_currency=usd&days=${encodeURIComponent(days)}`;

  const upstream = await fetch(url, {
    headers: {
      accept: "application/json",
      "User-Agent": "CryptoPanel/1.0 (Next.js; educational)",
    },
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
    headers: {
      accept: "application/json",
      "User-Agent": "CryptoPanel/1.0 (Next.js; educational)",
    },
    next: { revalidate: 120 },
  });

  if (!upstream.ok) {
    throw new Error("OHLC verisi alınamadı");
  }

  const data = (await upstream.json()) as CoinGeckoCandle[];
  return Array.isArray(data) ? data : [];
}

export type MarketChartPayload = {
  prices: [number, number][];
  total_volumes: [number, number][];
};

/** Fiyat + hacim zaman serisi (OHLC ile aynı `days` penceresi için kullanın) */
export async function fetchMarketChart(
  coinId: string,
  days: string
): Promise<MarketChartPayload> {
  const url = new URL(
    `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(
      coinId
    )}/market_chart`
  );
  url.searchParams.set("vs_currency", "usd");
  url.searchParams.set("days", days);

  const upstream = await fetch(url.toString(), {
    headers: {
      accept: "application/json",
      "User-Agent": "CryptoPanel/1.0 (Next.js; educational)",
    },
    next: { revalidate: 120 },
  });

  if (!upstream.ok) {
    throw new Error("Market chart alınamadı");
  }

  const data = (await upstream.json()) as {
    prices?: [number, number][];
    total_volumes?: [number, number][];
  };

  return {
    prices: data.prices ?? [],
    total_volumes: data.total_volumes ?? [],
  };
}
