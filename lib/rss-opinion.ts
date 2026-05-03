/**
 * Kamuya açık RSS’lerden başlık çeker — “ünlü analist” özel API’si yok;
 * CoinDesk / Cointelegraph vb. üzerinden piyasa yorumu haberleri gelir.
 */
export type RssHeadline = {
  title: string;
  link: string;
  feedLabel: string;
};

const OPINION_FEEDS: { url: string; label: string }[] = [
  {
    url: "https://www.coindesk.com/arc/outboundfeeds/rss/",
    label: "CoinDesk",
  },
  {
    url: "https://cointelegraph.com/rss",
    label: "Cointelegraph",
  },
  {
    url: "https://decrypt.co/feed",
    label: "Decrypt",
  },
];

function stripCdata(s: string): string {
  const m = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/i.exec(s.trim());
  return m ? m[1].trim() : s.trim();
}

/** Basit RSS 2.0 item ayrıştırması (bağımlılık yok) */
function parseRssItems(xml: string, feedLabel: string, perFeed: number): RssHeadline[] {
  const out: RssHeadline[] = [];
  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let m: RegExpExecArray | null;
  while ((m = itemRegex.exec(xml)) !== null && out.length < perFeed) {
    const block = m[1];
    const titleRaw =
      /<title[^>]*>([\s\S]*?)<\/title>/i.exec(block)?.[1] ?? "";
    const linkRaw =
      /<link[^>]*>([\s\S]*?)<\/link>/i.exec(block)?.[1]?.trim() ?? "";
    const title = stripCdata(titleRaw).replace(/<[^>]+>/g, "");
    const link = stripCdata(linkRaw);
    if (title && link) out.push({ title, link, feedLabel });
  }
  return out;
}

/** Atom (Decrypt vb.) */
function parseAtomEntries(
  xml: string,
  feedLabel: string,
  perFeed: number
): RssHeadline[] {
  const out: RssHeadline[] = [];
  const entryRe = /<entry\b[^>]*>([\s\S]*?)<\/entry>/gi;
  let m: RegExpExecArray | null;
  while ((m = entryRe.exec(xml)) !== null && out.length < perFeed) {
    const block = m[1];
    const titleRaw =
      /<title[^>]*>([\s\S]*?)<\/title>/i.exec(block)?.[1] ?? "";
    const href =
      /<link[^>]+href=["']([^"']+)["']/i.exec(block)?.[1]?.trim() ?? "";
    const title = stripCdata(titleRaw).replace(/<[^>]+>/g, "");
    if (title && href) out.push({ title, link: href, feedLabel });
  }
  return out;
}

export async function fetchOpinionRssHeadlines(
  maxPerFeed = 8
): Promise<RssHeadline[]> {
  const all: RssHeadline[] = [];
  await Promise.all(
    OPINION_FEEDS.map(async ({ url, label }) => {
      try {
        const res = await fetch(url, {
          headers: { accept: "application/rss+xml, application/xml, text/xml" },
          next: { revalidate: 300 },
        });
        if (!res.ok) return;
        const xml = await res.text();
        const rssItems = parseRssItems(xml, label, maxPerFeed);
        if (rssItems.length > 0) {
          all.push(...rssItems);
        } else {
          all.push(...parseAtomEntries(xml, label, maxPerFeed));
        }
      } catch {
        /* tek feed hatası tümünü düşürmesin */
      }
    })
  );
  const seen = new Set<string>();
  const deduped: RssHeadline[] = [];
  for (const h of all) {
    const k = h.title.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    deduped.push(h);
  }
  return deduped.slice(0, 24);
}
