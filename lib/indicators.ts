import type { Candle } from "@/lib/ohlc";

function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** Üssel hareketli ortalama serisi; ilk geçerli değer indeks period-1 */
function emaSeries(closes: number[], period: number): (number | null)[] {
  const out: (number | null)[] = closes.map(() => null);
  if (closes.length < period) return out;
  let ema = mean(closes.slice(0, period));
  out[period - 1] = ema;
  const k = 2 / (period + 1);
  for (let i = period; i < closes.length; i++) {
    ema = (closes[i] - ema) * k + ema;
    out[i] = ema;
  }
  return out;
}

function lastNonNull<T>(arr: (T | null)[]): T | null {
  for (let i = arr.length - 1; i >= 0; i--) {
    if (arr[i] !== null && arr[i] !== undefined) return arr[i] as T;
  }
  return null;
}

/** Wilder RSI(period), son değer */
export function rsiWilder(closes: number[], period = 14): number | null {
  if (closes.length < period + 1) return null;
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const ch = closes[i] - closes[i - 1];
    if (ch >= 0) avgGain += ch;
    else avgLoss -= ch;
  }
  avgGain /= period;
  avgLoss /= period;
  for (let i = period + 1; i < closes.length; i++) {
    const ch = closes[i] - closes[i - 1];
    const g = ch > 0 ? ch : 0;
    const l = ch < 0 ? -ch : 0;
    avgGain = (avgGain * (period - 1) + g) / period;
    avgLoss = (avgLoss * (period - 1) + l) / period;
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function smaLast(closes: number[], period: number): number | null {
  if (closes.length < period) return null;
  return mean(closes.slice(-period));
}

function trueRange(
  high: number,
  low: number,
  prevClose: number
): number {
  return Math.max(
    high - low,
    Math.abs(high - prevClose),
    Math.abs(low - prevClose)
  );
}

/** Wilder ATR(period), son mum */
export function atrWilder(candles: Candle[], period = 14): number | null {
  if (candles.length < period + 1) return null;
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    trs.push(
      trueRange(
        candles[i].high,
        candles[i].low,
        candles[i - 1].close
      )
    );
  }
  let atr = mean(trs.slice(0, period));
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
  }
  return atr;
}

function stdSample(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  const v =
    xs.reduce((s, x) => s + (x - m) * (x - m), 0) / (xs.length - 1);
  return Math.sqrt(v);
}

function linearRegressionLogSlope(
  closes: number[]
): { slopePerDay: number; logIntercept: number; n: number } | null {
  const n = closes.length;
  if (n < 5) return null;
  const y = closes.map((c) => Math.log(Math.max(c, 1e-12)));
  const xs = Array.from({ length: n }, (_, i) => i);
  const mx = mean(xs);
  const my = mean(y);
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (y[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  if (den === 0) return null;
  const slopePerDay = num / den;
  const logIntercept = my - slopePerDay * mx;
  return { slopePerDay, logIntercept, n };
}

/** Log doğrusal regresyonu ileri uzatma — yalnızca istatistiksel, fiyat garantisi değil */
export function logRegressionExtrapolationPct(
  closes: number[],
  horizonDays: number
): number | null {
  const reg = linearRegressionLogSlope(closes);
  if (!reg) return null;
  const lastIdx = reg.n - 1;
  const lastClose = closes[closes.length - 1];
  const logPred =
    reg.logIntercept + reg.slopePerDay * (lastIdx + horizonDays);
  const pred = Math.exp(logPred);
  return ((pred / lastClose) - 1) * 100;
}

export type TechnicalAnalysis = {
  veriKaynagi: "CoinGecko OHLC";
  mumSayisi: number;
  sonMumZamani: string;
  sonKapanis: number;
  /** Seçilen penceredeki en düşük / en yüksek kapanış */
  donemEnDusukKapanis: number;
  donemEnYuksekKapanis: number;
  /** Gerçek geçmiş getiri (kapanıştan kapanışa) */
  getiriYuzde_7g: number | null;
  getiriYuzde_30g: number | null;
  getiriYuzde_tumPencere: number | null;
  rsi14: number | null;
  sma20: number | null;
  sma50: number | null;
  /** Fiyat SMA20 üstünde mü */
  sma20Uzerinde: boolean | null;
  sma50Uzerinde: boolean | null;
  macdCizgisi: number | null;
  macdSinyal: number | null;
  macdHistogram: number | null;
  bollingerOrta: number | null;
  bollingerUst: number | null;
  bollingerAlt: number | null;
  /** Son kapanışa göre Bant genişliği içindeki konum: -1 alt bant, +1 üst bant */
  bollingerKonum: number | null;
  atr14: number | null;
  /** ATR / son kapanış — göreli volatilite */
  atr14Goreli: number | null;
  /** Son 20 gün kapanış getirilerinin yıllıklandırılmış std sapması (%) */
  volatiliteYillikYuzde: number | null;
  /** Log- doğrusal trendin son N gününe uydurulup 30 gün ileri taşınması (%) */
  regresyon30GunIzdusumYuzde: number | null;
  regresyonKullanilanGun: number;
};

export function buildTechnicalAnalysis(candles: Candle[]): TechnicalAnalysis {
  const closes = candles.map((c) => c.close);
  const last = candles[candles.length - 1];
  const sonKapanis = last.close;
  const donemEnDusukKapanis = Math.min(...closes);
  const donemEnYuksekKapanis = Math.max(...closes);

  const idx7 = closes.length > 7 ? closes.length - 1 - 7 : -1;
  const getiriYuzde_7g =
    idx7 >= 0 ? ((sonKapanis / closes[idx7]) - 1) * 100 : null;
  const idx30 = closes.length > 30 ? closes.length - 1 - 30 : -1;
  const getiriYuzde_30g =
    idx30 >= 0 ? ((sonKapanis / closes[idx30]) - 1) * 100 : null;
  const getiriYuzde_tumPencere =
    closes.length >= 2
      ? ((sonKapanis / closes[0]) - 1) * 100
      : null;

  const rsi14 = rsiWilder(closes, 14);
  const sma20 = smaLast(closes, 20);
  const sma50 = smaLast(closes, 50);

  const ema12 = emaSeries(closes, 12);
  const ema26 = emaSeries(closes, 26);
  const macdLine: (number | null)[] = closes.map((_, i) => {
    const a = ema12[i];
    const b = ema26[i];
    if (a === null || b === null) return null;
    return a - b;
  });
  const macdValues = macdLine.filter((x): x is number => x !== null);
  const signalSeries =
    macdValues.length >= 9 ? emaSeries(macdValues, 9) : [];
  const macdCizgisi = lastNonNull(macdLine);
  const macdSinyal =
    signalSeries.length > 0 ? lastNonNull(signalSeries) : null;
  const macdHistogram =
    macdCizgisi !== null && macdSinyal !== null
      ? macdCizgisi - macdSinyal
      : null;

  const bbMid = sma20;
  const bbStd =
    closes.length >= 20 ? stdSample(closes.slice(-20)) : null;
  const bollingerOrta = bbMid;
  const bollingerUst =
    bbMid !== null && bbStd !== null ? bbMid + 2 * bbStd : null;
  const bollingerAlt =
    bbMid !== null && bbStd !== null ? bbMid - 2 * bbStd : null;
  let bollingerKonum: number | null = null;
  if (
    bollingerUst !== null &&
    bollingerAlt !== null &&
    bollingerUst !== bollingerAlt
  ) {
    bollingerKonum =
      (2 * (sonKapanis - bollingerAlt)) / (bollingerUst - bollingerAlt) - 1;
  }

  const atr14 = atrWilder(candles, 14);
  const atr14Goreli =
    atr14 !== null && sonKapanis > 0 ? atr14 / sonKapanis : null;

  const rets: number[] = [];
  for (let i = closes.length - 19; i < closes.length; i++) {
    if (i <= 0) continue;
    rets.push(Math.log(closes[i] / closes[i - 1]));
  }
  const volatiliteYillikYuzde =
    rets.length >= 5
      ? stdSample(rets) * Math.sqrt(365) * 100
      : null;

  const regWindow = closes.slice(-30);
  const regresyon30GunIzdusumYuzde = logRegressionExtrapolationPct(
    regWindow,
    30
  );

  return {
    veriKaynagi: "CoinGecko OHLC",
    mumSayisi: candles.length,
    sonMumZamani: new Date(last.timeMs).toISOString(),
    sonKapanis,
    donemEnDusukKapanis,
    donemEnYuksekKapanis,
    getiriYuzde_7g,
    getiriYuzde_30g,
    getiriYuzde_tumPencere,
    rsi14,
    sma20,
    sma50,
    sma20Uzerinde: sma20 !== null ? sonKapanis > sma20 : null,
    sma50Uzerinde: sma50 !== null ? sonKapanis > sma50 : null,
    macdCizgisi,
    macdSinyal,
    macdHistogram,
    bollingerOrta,
    bollingerUst,
    bollingerAlt,
    bollingerKonum,
    atr14,
    atr14Goreli,
    volatiliteYillikYuzde,
    regresyon30GunIzdusumYuzde,
    regresyonKullanilanGun: regWindow.length,
  };
}
