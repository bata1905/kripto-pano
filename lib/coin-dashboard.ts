import { coinNewsCategory } from "@/lib/coins";
import { fetchOhlc } from "@/lib/coingecko";
import {
  fetchCoinTaggedNews,
  fetchGlobalCryptoNews,
  type CcNewsItem,
} from "@/lib/cryptocompare-news";
import { buildTechnicalAnalysis, type TechnicalAnalysis } from "@/lib/indicators";
import { parseOhlc, type CoinGeckoCandle } from "@/lib/ohlc";
import { fetchOpinionRssHeadlines, type RssHeadline } from "@/lib/rss-opinion";

export type CoinDashboardPayload = {
  coinId: string;
  ohlc: CoinGeckoCandle[];
  analysis: TechnicalAnalysis;
  newsGlobal: CcNewsItem[];
  newsCoin: CcNewsItem[];
  opinionRss: RssHeadline[];
  warnings: string[];
};

export async function getCoinDashboardData(
  coinId: string
): Promise<CoinDashboardPayload> {
  const warnings: string[] = [];

  const [ohlcRaw, newsGlobal, newsCoin, opinionRss] = await Promise.all([
    fetchOhlc(coinId, "90"),
    fetchGlobalCryptoNews(22).catch(() => {
      warnings.push("CryptoCompare genel haberler alınamadı.");
      return [] as CcNewsItem[];
    }),
    (async () => {
      const cat = coinNewsCategory(coinId);
      if (!cat) return [] as CcNewsItem[];
      return fetchCoinTaggedNews(cat, 16).catch(() => {
        warnings.push("Coin etiketli haberler alınamadı.");
        return [] as CcNewsItem[];
      });
    })(),
    fetchOpinionRssHeadlines(7).catch(() => {
      warnings.push("RSS başlıkları (CoinDesk / Cointelegraph / Decrypt) kısmen veya tamamen alınamadı.");
      return [] as RssHeadline[];
    }),
  ]);

  const candles = parseOhlc(ohlcRaw);
  if (candles.length < 2) {
    throw new Error("Yetersiz OHLC verisi");
  }

  const analysis = buildTechnicalAnalysis(candles);

  return {
    coinId,
    ohlc: ohlcRaw,
    analysis,
    newsGlobal,
    newsCoin,
    opinionRss,
    warnings,
  };
}
