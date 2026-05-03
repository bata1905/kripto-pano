/**
 * Günlük kapanış serisinden (son eldeki pencere, tipik ~1 yıl) ortalama
 * yükseliş / düşüş günü yüzdeleri.
 */

export type YillikGunlukGetiriOzeti = {
  /** Serideki günlük mum sayısı */
  kullanilanMum: number;
  /** n-1 günlük getiri gözlemi */
  gunlukGetiriSayisi: number;
  pozitifGunSayisi: number;
  negatifGunSayisi: number;
  /** |getiri| < 1e-6 kabul */
  duzGunSayisi: number;
  /** Sadece pozitif kapanış günlerinin ortalama günlük % getirisi */
  ortalamaYukselisGunYuzde: number | null;
  /** Sadece negatif kapanış günlerinin ortalama günlük % getiri (negatif sayı) */
  ortalamaDususGunYuzde: number | null;
  /** Tüm günlerin ortalama mutlak günlük % hareketi */
  ortalamaMutlakGunlukHareketYuzde: number | null;
};

export function hesaplaYillikGunlukGetiriOzeti(
  closes: number[]
): YillikGunlukGetiriOzeti {
  const bos: YillikGunlukGetiriOzeti = {
    kullanilanMum: closes.length,
    gunlukGetiriSayisi: 0,
    pozitifGunSayisi: 0,
    negatifGunSayisi: 0,
    duzGunSayisi: 0,
    ortalamaYukselisGunYuzde: null,
    ortalamaDususGunYuzde: null,
    ortalamaMutlakGunlukHareketYuzde: null,
  };

  if (closes.length < 2) return bos;

  const yuzdeler: number[] = [];
  const poz: number[] = [];
  const neg: number[] = [];
  let duz = 0;

  for (let i = 1; i < closes.length; i++) {
    const prev = closes[i - 1];
    if (prev <= 0) continue;
    const r = ((closes[i] / prev) - 1) * 100;
    yuzdeler.push(r);
    if (r > 1e-6) poz.push(r);
    else if (r < -1e-6) neg.push(r);
    else duz += 1;
  }

  const mean = (xs: number[]) =>
    xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN;

  const mutlakOrt =
    yuzdeler.length > 0
      ? yuzdeler.reduce((a, b) => a + Math.abs(b), 0) / yuzdeler.length
      : NaN;

  return {
    kullanilanMum: closes.length,
    gunlukGetiriSayisi: yuzdeler.length,
    pozitifGunSayisi: poz.length,
    negatifGunSayisi: neg.length,
    duzGunSayisi: duz,
    ortalamaYukselisGunYuzde: poz.length ? mean(poz) : null,
    ortalamaDususGunYuzde: neg.length ? mean(neg) : null,
    ortalamaMutlakGunlukHareketYuzde: Number.isFinite(mutlakOrt)
      ? mutlakOrt
      : null,
  };
}
