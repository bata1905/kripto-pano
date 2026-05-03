export type FearGreedSon = {
  value: number;
  classification: string;
};

/** CoinGecko /global — BTC piyasa değeri payı (%) */
export async function fetchBtcDominanceYuzde(): Promise<number | null> {
  const upstream = await fetch("https://api.coingecko.com/api/v3/global", {
    headers: {
      accept: "application/json",
      "User-Agent": "CryptoPanel/1.0 (Next.js; educational)",
    },
    next: { revalidate: 300 },
  });
  if (!upstream.ok) return null;
  const body = (await upstream.json()) as {
    data?: { market_cap_percentage?: { btc?: number } };
  };
  const btc = body.data?.market_cap_percentage?.btc;
  return typeof btc === "number" && Number.isFinite(btc) ? btc : null;
}

/** alternative.me Crypto Fear & Greed */
export async function fetchFearGreedLatest(): Promise<FearGreedSon | null> {
  const upstream = await fetch(
    "https://api.alternative.me/fng/?limit=1",
    {
      headers: { accept: "application/json" },
      next: { revalidate: 3600 },
    }
  );
  if (!upstream.ok) return null;
  const j = (await upstream.json()) as {
    data?: Array<{ value?: string; value_classification?: string }>;
  };
  const row = j.data?.[0];
  if (!row?.value) return null;
  const value = parseInt(row.value, 10);
  if (!Number.isFinite(value)) return null;
  return {
    value,
    classification: String(row.value_classification ?? ""),
  };
}
