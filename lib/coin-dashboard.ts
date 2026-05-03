import { fetchMarketChart, fetchOhlc } from "@/lib/coingecko";
import {
  fetchCoinTaggedNews,
  fetchGlobalCryptoNews,
  type CcNewsItem,
} from "@/lib/cryptocompare-news";
import { resolveNewsTag } from "@/lib/coins";
import {
  fetchBtcDominanceYuzde,
  fetchFearGreedLatest,
} from "@/lib/dis-faktorler";
import { buildTechnicalAnalysis, type TechnicalAnalysis } from "@/lib/indicators";
import {
  candlesToOhlcvBars,
  volumeByUtcDayFromChart,
  type GunlukOhlcvBar,
} from "@/lib/ohlcv-bars";
import { parseOhlc, type CoinGeckoCandle } from "@/lib/ohlc";
import { fetchOpinionRssHeadlines, type RssHeadline } from "@/lib/rss-opinion";

export type { GunlukOhlcvBar } from "@/lib/ohlcv-bars";

/** Panel / ML için İngilizce alan adları (değerler mevcut göstergelerle uyumlu) */
export type IngilizceTeknikOzellikler = {
  ma_7: number | null;
  ma_30: number | null;
  rsi: number | null;
  macd: number | null;
  bollinger_upper: number | null;
  bollinger_lower: number | null;
  /** Yıllıklandırılmış günlük getiri oynaklığı % (son ~20 gün) */
  volatility: number | null;
};

export type DisFaktorler = {
  btc_dominance: number | null;
  fear_greed_index: number | null;
  fear_greed_label: string | null;
  google_trends: { score: number | null; not_tr: string };
  twitter_sentiment: { score: number | null; not_tr: string };
};

function buildIngilizceTeknik(
  a: TechnicalAnalysis
): IngilizceTeknikOzellikler {
  return {
    ma_7: a.ma7,
    ma_30: a.ma30,
    rsi: a.rsi14,
    macd: a.macdCizgisi,
    bollinger_upper: a.bollingerUst,
    bollinger_lower: a.bollingerAlt,
    volatility: a.volatiliteYillikYuzde,
  };
}

const GOOGLE_TRENDS_NOT =
  "Ücretsiz/resmî Google Trends API’si entegre değil; SerpAPI veya sunucu tarafı pytrends ile skor eklenebilir.";
const TWITTER_SENT_NOT =
  "X/Twitter duyarlılık ucu yapılandırılmadı; istenirse ücretli sentiment API’si bağlanabilir.";

export type CoinDashboardPayload = {
  coinId: string;
  ohlc: CoinGeckoCandle[];
  /** date, open, high, low, close, volume — hacim market_chart ile eşlenir */
  ohlcvGunluk: GunlukOhlcvBar[];
  teknikOzellikIngilizce: IngilizceTeknikOzellikler;
  disFaktorler: DisFaktorler;
  analysis: TechnicalAnalysis;
  newsGlobal: CcNewsItem[];
  newsCoin: CcNewsItem[];
  opinionRss: RssHeadline[];
  warnings: string[];
};

export async function getCoinDashboardData(
  coinId: string,
  newsSymbol?: string | null
): Promise<CoinDashboardPayload> {
  const newsTag = resolveNewsTag(coinId, newsSymbol);

  const [
    ohlcRaw,
    chartRes,
    btcDom,
    fearGreed,
    newsGlobal,
    newsCoin,
    opinionRss,
  ] = await Promise.all([
    fetchOhlc(coinId, "365"),
    fetchMarketChart(coinId, "365").catch(() => null),
    fetchBtcDominanceYuzde().catch(() => null),
    fetchFearGreedLatest().catch(() => null),
    fetchGlobalCryptoNews(22).catch(() => [] as CcNewsItem[]),
    (async () => {
      if (!newsTag) return [] as CcNewsItem[];
      return fetchCoinTaggedNews(newsTag, 16).catch(() => [] as CcNewsItem[]);
    })(),
    fetchOpinionRssHeadlines(8).catch(() => [] as RssHeadline[]),
  ]);

  const candles = parseOhlc(ohlcRaw);
  if (candles.length < 2) {
    throw new Error("Yetersiz OHLC verisi");
  }

  const analysis = buildTechnicalAnalysis(candles);
  const teknikOzellikIngilizce = buildIngilizceTeknik(analysis);

  const volMap = chartRes
    ? volumeByUtcDayFromChart(chartRes.total_volumes)
    : new Map<string, number>();
  const ohlcvGunluk = candlesToOhlcvBars(candles, volMap);

  const disFaktorler: DisFaktorler = {
    btc_dominance: btcDom,
    fear_greed_index: fearGreed?.value ?? null,
    fear_greed_label: fearGreed?.classification ?? null,
    google_trends: { score: null, not_tr: GOOGLE_TRENDS_NOT },
    twitter_sentiment: { score: null, not_tr: TWITTER_SENT_NOT },
  };

  const anyNews =
    newsGlobal.length + newsCoin.length + opinionRss.length > 0;
  const warnings: string[] = [];
  if (!anyNews) {
    warnings.push(
      "Haber akışı şu an boş (RSS ve CryptoCompare yanıt vermedi veya kotayı aştınız). Grafik ve teknik analiz kullanılabilir."
    );
  }
  if (!chartRes) {
    warnings.push(
      "İşlem hacmi (volume) alınamadı; OHLCV satırlarında volume alanı boş olabilir."
    );
  } else {
    const son = ohlcvGunluk[ohlcvGunluk.length - 1];
    if (son && son.volume === null) {
      warnings.push(
        "Son mum için hacim günü eşleşmedi (UTC günü); CoinGecko OHLC ile market_chart zaman damgası farkı olabilir."
      );
    }
  }

  return {
    coinId,
    ohlc: ohlcRaw,
    ohlcvGunluk,
    teknikOzellikIngilizce,
    disFaktorler,
    analysis,
    newsGlobal,
    newsCoin,
    opinionRss,
    warnings,
  };
}
