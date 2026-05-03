import type { CoinDashboardPayload } from "@/lib/coin-dashboard";

function grafikMetni(g: CoinDashboardPayload["analysis"]["grafikYapisi"]): string {
  const d = g.destekler
    .map(
      (x) =>
        `$${x.usd.toFixed(2)} (kapanıştan ~%${x.sonKapanisaGoreYuzde.toFixed(2)} aşağı)`
    )
    .join("; ") || "—";
  const r = g.direncler
    .map(
      (x) =>
        `$${x.usd.toFixed(2)} (kapanıştan ~%${x.sonKapanisaGoreYuzde.toFixed(2)} yukarı)`
    )
    .join("; ") || "—";
  return `
Yapısal yön: ${g.yonelim} — ${g.yonelimAciklama}
Son mum: ${g.sonMumOzeti}
20 günlük kanal: üst $${g.kanal20GunUst.toFixed(2)}, alt $${g.kanal20GunAlt.toFixed(2)}, kapanış band içinde ~%${g.kanalIciKonumYuzde.toFixed(0)} (0=alt, 100=üst)
Swing destek adayları (yakından): ${d}
Swing direnç adayları (yakından): ${r}
Özet: ${g.ozetCumle}
`.trim();
}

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
  const t = data.teknikOzellikIngilizce;
  const sonBar = data.ohlcvGunluk[data.ohlcvGunluk.length - 1];
  const d = data.disFaktorler;
  const teknik = `
Son kapanış USD: ${a.sonKapanis}
RSI14: ${a.rsi14 ?? "—"}
SMA7/SMA30/SMA20/SMA50: ${a.ma7 ?? "—"} / ${a.ma30 ?? "—"} / ${a.sma20 ?? "—"} / ${a.sma50 ?? "—"}
MACD / sinyal / hist: ${a.macdCizgisi ?? "—"} / ${a.macdSinyal ?? "—"} / ${a.macdHistogram ?? "—"}
Getiri % (7g / 30g / pencere): ${a.getiriYuzde_7g ?? "—"} / ${a.getiriYuzde_30g ?? "—"} / ${a.getiriYuzde_tumPencere ?? "—"}
ATR14 USD: ${a.atr14 ?? "—"}; yıllıklandırılmış günlük oynaklık yaklaşımı %: ${a.volatiliteYillikYuzde ?? "—"}
İngilizce alan adları (tek satır): ma_7=${t.ma_7 ?? "—"}, ma_30=${t.ma_30 ?? "—"}, rsi=${t.rsi ?? "—"}, macd=${t.macd ?? "—"}, bollinger_upper=${t.bollinger_upper ?? "—"}, bollinger_lower=${t.bollinger_lower ?? "—"}, volatility=${t.volatility ?? "—"}
`.trim();

  const sonOhlcv = sonBar
    ? `date=${sonBar.date}, open=${sonBar.open}, high=${sonBar.high}, low=${sonBar.low}, close=${sonBar.close}, volume=${sonBar.volume ?? "null"}`
    : "(OHLCV yok)";

  const disSatir = `
BTC dominansı %: ${d.btc_dominance ?? "—"}
Fear & Greed endeksi: ${d.fear_greed_index ?? "—"} (${d.fear_greed_label ?? "—"})
Google Trends skoru: ${d.google_trends.score ?? "—"} — ${d.google_trends.not_tr}
Twitter/X sentiment skoru: ${d.twitter_sentiment.score ?? "—"} — ${d.twitter_sentiment.not_tr}
`.trim();

  const grafik = grafikMetni(a.grafikYapisi);

  const zaman =
    a.zamanSenaryolari.length === 0
      ? "(Senaryo yok — yetersiz veri.)"
      : a.zamanSenaryolari
          .map(
            (z) =>
              `${z.gun} gün: medyan $${z.medyanUsd.toFixed(2)} (${z.medyanKapanisaGoreYuzde.toFixed(1)}%), %10–%90 aralığı $${z.alt10Usd.toFixed(2)} – $${z.ust90Usd.toFixed(2)}`
          )
          .join("\n");

  const regresyon = `
Log-regresyon (son ${a.regresyonKullanilanGun} günlük kapanışa uyum, ileri izdüşüm — son kapanışa göre % ve USD):
- 7 gün: ${a.regresyonHedef7Gun ? `$${a.regresyonHedef7Gun.usd.toFixed(2)} (${a.regresyonHedef7Gun.yuzde.toFixed(2)}%)` : "—"}
- 30 gün: ${a.regresyonHedef30Gun ? `$${a.regresyonHedef30Gun.usd.toFixed(2)} (${a.regresyonHedef30Gun.yuzde.toFixed(2)}%)` : "—"}
- 90 gün: ${a.regresyonHedef90Gun ? `$${a.regresyonHedef90Gun.usd.toFixed(2)} (${a.regresyonHedef90Gun.yuzde.toFixed(2)}%)` : "—"}
- 365 gün: ${a.regresyonHedef365Gun ? `$${a.regresyonHedef365Gun.usd.toFixed(2)} (${a.regresyonHedef365Gun.yuzde.toFixed(2)}%)` : "—"}
`.trim();

  const y = a.yillikGunlukGetiriOzeti;
  const yGunluk = `
Aynı mum penceresinde (${y.kullanilanMum} mum, ${y.gunlukGetiriSayisi} günlük getiri) ortalama günlük hareket:
- Yukarı gün sayısı: ${y.pozitifGunSayisi}, ortalama günlük yükseliş %: ${y.ortalamaYukselisGunYuzde != null ? y.ortalamaYukselisGunYuzde.toFixed(3) : "—"}
- Aşağı gün sayısı: ${y.negatifGunSayisi}, ortalama günlük düşüş %: ${y.ortalamaDususGunYuzde != null ? y.ortalamaDususGunYuzde.toFixed(3) : "—"}
- Düz gün: ${y.duzGunSayisi}; ortalama mutlak günlük %: ${y.ortalamaMutlakGunlukHareketYuzde != null ? y.ortalamaMutlakGunlukHareketYuzde.toFixed(3) : "—"}
`.trim();

  const system = `Sen finansal haber ve teknik veri özetleyicisisin. Yanıtın Türkçe olsun.
Kurallar:
- Yatırım tavsiyesi verme; "al/sat" deme.
- Aşağıdaki "zaman senaryoları" geçmiş getirilerin bootstrap tekrarıdır; tek bir gelecek fiyat iddiası üretme.
- "Log-regresyon" tek doğruya uyum ve dışarı taşırma; gerçek fiyat garantisi değildir.
- Grafik bölümü mum OHLC’den çıkarılmış swing/kanal özetidir; piksel grafiği okumaz, sayısal grafik verisidir.
- Haber başlıkları üçüncü taraf kaynaklardır; doğruluk garantisi yok.
- Ünlü analist görüşü yalnızca aşağıdaki kamusal RSS ve haber başlıklarında geçenlere dayan; uydurma.
- Madde işaretleri kullan; kısa ve net ol.`;

  const user = `Coin: ${data.coinId}

=== Göstergeler (kapanış serisi) ===
${teknik}

=== Son gün OHLCV (temel fiyat + hacim) ===
${sonOhlcv}

=== Dış faktörler (piyasa geneli) ===
${disSatir}

=== Grafik yapısı (OHLC mum — swing tepe/dip ve 20 günlük kanal) ===
${grafik}

=== Zaman senaryoları (bootstrap, medyan ve %10–%90 bant) ===
${zaman}
Not: ${a.zamanSenaryosuNotu}

=== Log-regresyon izdüşümü ===
${regresyon}

=== Günlük yukarı / aşağı ortalamaları (regresyon penceresiyle aynı seri) ===
${yGunluk}

=== Genel kripto haber başlıkları (CryptoCompare) ===
${gNews || "(boş)"}

=== Bu coin ile etiketlenen haberler (CryptoCompare) ===
${cNews || "(boş)"}

=== Seçilmiş medya RSS başlıkları (CoinDesk, Cointelegraph, Decrypt) ===
${rss || "(boş)"}

Görev: (1) Grafik yapısı + göstergeleri birlikte 4-6 cümleyle ilişkilendir. (2) Bootstrap ile log-regresyonu ayır; günlük ortalama yükseliş/düşüş ile regresyon eğimini bir cümlede karşılaştırmaya çalışma zorunluluğu yok ama tutarlıysa kısaca değin. (3) Haber ve RSS ana temalarını 4-6 maddeyle özetle. (4) Kısa "dikkat": veri gecikmesi, rejim değişimi, tek başına gösterge yeterli değildir.`;

  return { system, user };
}
