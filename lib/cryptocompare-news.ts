export type CcNewsItem = {
  title: string;
  url: string;
  source: string;
  publishedOn: number;
  categories: string[];
};

type CcResponse = {
  Data?: Array<{
    title: string;
    url: string;
    source: string;
    published_on: number;
    categories?: string;
  }>;
  Message?: string;
};

function normalizeItem(raw: NonNullable<CcResponse["Data"]>[0]): CcNewsItem {
  const cats = raw.categories
    ? raw.categories.split("|").map((s) => s.trim()).filter(Boolean)
    : [];
  return {
    title: raw.title?.trim() || "Başlıksız",
    url: raw.url || "",
    source: raw.source || "",
    publishedOn: raw.published_on || 0,
    categories: cats,
  };
}

async function fetchCcNews(
  searchParams: Record<string, string>
): Promise<CcNewsItem[]> {
  const u = new URL("https://min-api.cryptocompare.com/data/v2/news/");
  u.searchParams.set("lang", "EN");
  for (const [k, v] of Object.entries(searchParams)) {
    if (v) u.searchParams.set(k, v);
  }

  const res = await fetch(u.toString(), {
    headers: {
      accept: "application/json",
      "User-Agent": "CryptoPanel/1.0 (Next.js; educational)",
    },
    next: { revalidate: 90 },
  });

  if (!res.ok) {
    throw new Error(`CryptoCompare HTTP ${res.status}`);
  }

  const json = (await res.json()) as CcResponse;
  if (!json.Data?.length) {
    if (json.Message) throw new Error(json.Message);
    return [];
  }
  return json.Data.map(normalizeItem);
}

/** Genel kripto haber akışı */
export async function fetchGlobalCryptoNews(limit = 25): Promise<CcNewsItem[]> {
  const items = await fetchCcNews({});
  return items.slice(0, limit);
}

/** Belirli coin / token etiketine göre filtre (örn. BTC, ETH) */
export async function fetchCoinTaggedNews(
  category: string,
  limit = 20
): Promise<CcNewsItem[]> {
  const items = await fetchCcNews({ categories: category });
  return items.slice(0, limit);
}
