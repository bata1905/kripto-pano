/**
 * Geçmiş günlük log-getirilerden bootstrap ile ileri fiyat dağılımı.
 * Gelecek fiyatı tahmin etmez; "geçmiş tekrarlansa" dağılım özeti verir.
 */

export type ZamanSenaryosuSatir = {
  gun: number;
  medyanUsd: number;
  alt10Usd: number;
  ust90Usd: number;
  /** Son kapanışa göre medyan değişim % */
  medyanKapanisaGoreYuzde: number;
};

export type ZamanSenaryosuSonuc = {
  satirlar: ZamanSenaryosuSatir[];
  /** Kullanıcıya kısa uyarı */
  notTr: string;
};

function persentilSirali(sorted: number[], q: number): number {
  if (sorted.length === 0) return NaN;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor(q * (sorted.length - 1)))
  );
  return sorted[idx];
}

export function hesaplaZamanSenaryolari(
  closes: number[],
  horizons: number[] = [7, 30, 90, 365],
  simCount = 2200
): ZamanSenaryosuSonuc {
  const notTr =
    "Geçmiş günlük getiriler (bootstrap, bağımsız örnekleme) ile üretilmiş senaryo bantlarıdır. Piyasa rejimi değişirse anlamsızlaşır; yatırım tavsiyesi değildir.";

  if (closes.length < 25) {
    return {
      satirlar: [],
      notTr:
        notTr +
        " Yeterli günlük kapanış yok; senaryo hesaplanmadı.",
    };
  }

  const logGetiri: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    const r = Math.log(closes[i] / closes[i - 1]);
    if (Number.isFinite(r)) logGetiri.push(r);
  }

  if (logGetiri.length < 20) {
    return { satirlar: [], notTr: notTr + " Getiri serisi kısa." };
  }

  const s0 = closes[closes.length - 1];
  const satirlar: ZamanSenaryosuSatir[] = [];

  for (const T of horizons) {
    const sonuclar: number[] = [];
    for (let s = 0; s < simCount; s++) {
      let toplamLog = 0;
      for (let t = 0; t < T; t++) {
        const j = Math.floor(Math.random() * logGetiri.length);
        toplamLog += logGetiri[j];
      }
      sonuclar.push(s0 * Math.exp(toplamLog));
    }
    sonuclar.sort((a, b) => a - b);
    const alt10Usd = persentilSirali(sonuclar, 0.1);
    const medyanUsd = persentilSirali(sonuclar, 0.5);
    const ust90Usd = persentilSirali(sonuclar, 0.9);
    satirlar.push({
      gun: T,
      medyanUsd,
      alt10Usd,
      ust90Usd,
      medyanKapanisaGoreYuzde: ((medyanUsd / s0) - 1) * 100,
    });
  }

  return { satirlar, notTr };
}
