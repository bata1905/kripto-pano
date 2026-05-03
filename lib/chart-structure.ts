import type { Candle } from "@/lib/ohlc";

/** OHLC mumlarından swing pivotları — grafikteki tepe/dip bölgeleri */
const PIVOT_YARIM = 2;

export type GrafikSeviye = {
  usd: number;
  /** Destek: kapanışın altında ne kadar %; direnç: üstünde ne kadar % */
  sonKapanisaGoreYuzde: number;
};

export type GrafikYapisi = {
  /** Mum OHLC’den türetilen yapı; piksel grafiği değil */
  veriAciklama: string;
  yonelim: "yukselis" | "dusus" | "yatay";
  yonelimAciklama: string;
  destekler: GrafikSeviye[];
  direncler: GrafikSeviye[];
  kanal20GunUst: number;
  kanal20GunAlt: number;
  /** Son kapanışın son 20 günlük yüksek–düşük bandı içindeki konumu 0–100 */
  kanalIciKonumYuzde: number;
  sonMumOzeti: string;
  ozetCumle: string;
  pivotYarimGenislik: number;
};

function swingTepeIndeksleri(candles: Candle[], w: number): number[] {
  const idx: number[] = [];
  for (let i = w; i < candles.length - w; i++) {
    const h = candles[i].high;
    let ok = true;
    for (let k = 1; k <= w; k++) {
      if (h <= candles[i - k].high || h <= candles[i + k].high) {
        ok = false;
        break;
      }
    }
    if (ok) idx.push(i);
  }
  return idx;
}

function swingDipIndeksleri(candles: Candle[], w: number): number[] {
  const idx: number[] = [];
  for (let i = w; i < candles.length - w; i++) {
    const lo = candles[i].low;
    let ok = true;
    for (let k = 1; k <= w; k++) {
      if (lo >= candles[i - k].low || lo >= candles[i + k].low) {
        ok = false;
        break;
      }
    }
    if (ok) idx.push(i);
  }
  return idx;
}

function benzersizSeviyeler(
  fiyatlar: number[],
  birlestirOran: number
): number[] {
  const s = [...new Set(fiyatlar)].sort((a, b) => a - b);
  if (s.length === 0) return [];
  const out: number[] = [s[0]];
  for (let i = 1; i < s.length; i++) {
    const prev = out[out.length - 1];
    if (Math.abs(s[i] - prev) / prev > birlestirOran) out.push(s[i]);
  }
  return out;
}

function sonMumMetni(c: Candle): string {
  const govdeOran =
    c.open > 0 ? Math.abs(c.close - c.open) / c.open : 0;
  const yukari = c.close >= c.open;
  const fitilUst = c.high - Math.max(c.open, c.close);
  const fitilAlt = Math.min(c.open, c.close) - c.low;
  const govde = Math.abs(c.close - c.open);
  if (govdeOran < 0.0015)
    return "Son gün: dar gövdeli / denge bölgesine yakın mum.";
  if (fitilUst > govde * 2 && fitilAlt < govde * 0.5)
    return yukari
      ? "Son gün: üstte belirgin fitil (satış baskısı izlenimi)."
      : "Son gün: üst fitil uzun.";
  if (fitilAlt > govde * 2 && fitilUst < govde * 0.5)
    return yukari
      ? "Son gün: altta uzun fitil (dip alım izlenimi)."
      : "Son gün: alt fitil baskın.";
  return yukari
    ? "Son gün: kapanış açılışın üzerinde (yeşil baskı)."
    : "Son gün: kapanış açılışın altında (kırmızı baskı).";
}

export function analyzeGrafikYapisi(candles: Candle[]): GrafikYapisi {
  const w = PIVOT_YARIM;
  const close = candles[candles.length - 1].close;
  const last = candles[candles.length - 1];

  const tepeIdx = swingTepeIndeksleri(candles, w);
  const dipIdx = swingDipIndeksleri(candles, w);

  const tepeFiyatlar = tepeIdx.map((i) => candles[i].high);
  const dipFiyatlar = dipIdx.map((i) => candles[i].low);

  const destekFiyatHam = dipFiyatlar.filter((p) => p < close);
  const direncFiyatHam = tepeFiyatlar.filter((p) => p > close);

  /** Kapanışa en yakın destek = alttaki en yüksek pivot */
  const destekUsd = benzersizSeviyeler(destekFiyatHam, 0.004)
    .filter((p) => p < close)
    .sort((a, b) => b - a)
    .slice(0, 4);

  /** Kapanışa en yakın direnç = üstteki en düşük pivot */
  const direncUsd = benzersizSeviyeler(direncFiyatHam, 0.004)
    .filter((p) => p > close)
    .sort((a, b) => a - b)
    .slice(0, 4);

  const destekler: GrafikSeviye[] = destekUsd.map((usd) => ({
    usd,
    sonKapanisaGoreYuzde: ((close - usd) / close) * 100,
  }));

  const direncler: GrafikSeviye[] = direncUsd.map((usd) => ({
    usd,
    sonKapanisaGoreYuzde: ((usd - close) / close) * 100,
  }));

  const son20 = candles.slice(-20);
  const kanal20GunUst = Math.max(...son20.map((c) => c.high));
  const kanal20GunAlt = Math.min(...son20.map((c) => c.low));
  const kanalIciKonumYuzde =
    kanal20GunUst > kanal20GunAlt
      ? ((close - kanal20GunAlt) / (kanal20GunUst - kanal20GunAlt)) * 100
      : 50;

  const sonTepe = tepeIdx.filter((i) => i < candles.length - w).slice(-2);
  const sonDip = dipIdx.filter((i) => i < candles.length - w).slice(-2);

  let yonelim: GrafikYapisi["yonelim"] = "yatay";
  if (sonTepe.length >= 2 && sonDip.length >= 2) {
    const h1 = candles[sonTepe[sonTepe.length - 2]].high;
    const h2 = candles[sonTepe[sonTepe.length - 1]].high;
    const l1 = candles[sonDip[sonDip.length - 2]].low;
    const l2 = candles[sonDip[sonDip.length - 1]].low;
    if (h2 > h1 && l2 > l1) yonelim = "yukselis";
    else if (h2 < h1 && l2 < l1) yonelim = "dusus";
  } else {
    if (kanalIciKonumYuzde >= 72) yonelim = "yukselis";
    else if (kanalIciKonumYuzde <= 28) yonelim = "dusus";
  }

  const yonelimAciklama =
    yonelim === "yukselis"
      ? "Son swing’lerde daha yüksek tepeler ve dipler (HH / HL) öne çıkıyor."
      : yonelim === "dusus"
        ? "Son swing’lerde daha alçak tepeler ve dipler (LH / LL) öne çıkıyor."
        : "Tepe ve dip sırası karışık veya yatay bant içinde — belirgin trend zayıf.";

  const d0 = destekler[0];
  const r0 = direncler[0];
  const ozetCumle = [
    `Son kapanış $${close.toFixed(2)}.`,
    d0
      ? `En yakın swing destek yaklaşık $${d0.usd.toFixed(2)} (kapanışın ~%${d0.sonKapanisaGoreYuzde.toFixed(2)} altında).`
      : "Hemen altında net bir swing dibi seçilemedi (veri veya volatilite).",
    r0
      ? `En yakın swing direnç yaklaşık $${r0.usd.toFixed(2)} (kapanışın ~%${r0.sonKapanisaGoreYuzde.toFixed(2)} üstünde).`
      : "Hemen üstte net bir swing tepesi seçilemedi.",
    `Son 20 günlük kanalda konum ~%${kanalIciKonumYuzde.toFixed(0)} (0=alt, 100=üst).`,
  ].join(" ");

  return {
    veriAciklama:
      "Günlük OHLC mumlarından pivot (swing) tepe/dip ve 20 günlük kanal; grafikle aynı sayısal veri.",
    yonelim,
    yonelimAciklama,
    destekler,
    direncler,
    kanal20GunUst,
    kanal20GunAlt,
    kanalIciKonumYuzde,
    sonMumOzeti: sonMumMetni(last),
    ozetCumle,
    pivotYarimGenislik: w,
  };
}
