import type { CoinDashboardPayload } from "@/lib/coin-dashboard";

export function buildAiBriefPrompt(data: CoinDashboardPayload): {
  system: string;
  user: string;
} {
  const gNews = data.newsGlobal
    .slice(0, 14)
    .map((n) => `- (${n.source}) ${n.title}`)
    .join("\n");
  const cNews = data.newsCoin
    .slice(0, 12)
    .map((n) => `- (${n.source}) ${n.title}`)
    .join("\n");
  const rss = data.opinionRss
    .slice(0, 12)
    .map((r) => `- [${r.feedLabel}] ${r.title}`)
    .join("\n");

  const a = data.analysis;
  const teknik = `
Son kapanış USD: ${a.sonKapanis}
RSI14: ${a.rsi14 ?? "—"}
SMA20/SMA50: ${a.sma20 ?? "—"} / ${a.sma50 ?? "—"}
MACD / sinyal / hist: ${a.macdCizgisi ?? "—"} / ${a.macdSinyal ?? "—"} / ${a.macdHistogram ?? "—"}
Getiri % (7g / 30g / pencere): ${a.getiriYuzde_7g ?? "—"} / ${a.getiriYuzde_30g ?? "—"} / ${a.getiriYuzde_tumPencere ?? "—"}
ATR14 USD: ${a.atr14 ?? "—"}; yıllıklandırılmış günlük oynaklık yaklaşımı %: ${a.volatiliteYillikYuzde ?? "—"}
Log-regresyon 30g izdüşüm % (saf istatistik): ${a.regresyon30GunIzdusumYuzde ?? "—"}
`.trim();

  const system = `Sen finansal haber ve teknik veri özetleyicisisin. Yanıtın Türkçe olsun.
Kurallar:
- Yatırım tavsiyesi verme; "al/sat" deme.
- Haber başlıkları üçüncü taraf kaynaklardır; doğruluk garantisi yok.
- Ünlü analist görüşü yalnızca aşağıdaki kamusal RSS ve haber başlıklarında geçenlere dayan; uydurma.
- Madde işaretleri kullan; kısa ve net ol.`;

  const user = `Coin: ${data.coinId}

=== Hesaplanmış teknik özet (gerçek OHLC) ===
${teknik}

=== Genel kripto haber başlıkları (CryptoCompare) ===
${gNews || "(boş)"}

=== Bu coin ile etiketlenen haberler (CryptoCompare) ===
${cNews || "(boş)"}

=== Seçilmiş medya RSS başlıkları (CoinDesk, Cointelegraph, Decrypt) ===
${rss || "(boş)"}

Görev: (1) Teknik tabloyu 3-5 cümleyle yorumla. (2) Haber ve RSS yüzeyindeki ana temaları 4-6 maddeyle özetle. (3) Bir "dikkat" paragrafı: veri gecikmeleri, manipülasyon riski, teknik göstergenin tek başına yeterli olmadığı.`;

  return { system, user };
}
