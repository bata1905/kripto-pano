import type { Candle } from "@/lib/ohlc";
import { utcDateKeyFromMs } from "@/lib/ohlcv-bars";
import { logRegressionTarget } from "@/lib/indicators";

export type YediGunLogRegGeriTestSatir = {
  coinId: string;
  symbol: string;
  rank: number | null;
  durum: "ok" | "yetersiz_veri" | "fetch_hatasi";
  /** Son mumdan 7 gün önceki güne kadar seriyle üretilen 7g log-reg % */
  tahminYuzde7: number | null;
  /** Aynı referanstan son güne gerçekleşen kapanış getirisi % */
  gerceklesenYuzde7: number | null;
  mutlakHataYuzde: number | null;
  yonEslesiyor: boolean | null;
  /** |tahmin − gerçek| ≤ eşik */
  esikIcinde: boolean | null;
  referansTarih: string | null;
  hedefTarih: string | null;
  mumSayisi: number;
};

const MIN_MUM = 45;

/**
 * Geçmişe dönük 7 gün: son mumdan 7 gün önceki kapanışa kadar regresyon penceresi,
 * o günün “bugünü” için 7g ufuk tahmini; gerçekleşen = son kapanışa göre sonraki 7 günlük getiri.
 * (Canlıda “bir hafta bekle” yerine aynı mantığın son tamamlanmış 7 günlük segmenti.)
 */
export function yediGunLogRegGeriTest(
  candles: Candle[],
  coinId: string,
  symbol: string,
  rank: number | null
): YediGunLogRegGeriTestSatir {
  const n = candles.length;
  const closes = candles.map((c) => c.close);
  const bos = (
    durum: "ok" | "yetersiz_veri" | "fetch_hatasi"
  ): YediGunLogRegGeriTestSatir => ({
    coinId,
    symbol,
    rank,
    durum,
    tahminYuzde7: null,
    gerceklesenYuzde7: null,
    mutlakHataYuzde: null,
    yonEslesiyor: null,
    esikIcinde: null,
    referansTarih: null,
    hedefTarih: null,
    mumSayisi: n,
  });

  if (n < MIN_MUM) {
    return bos("yetersiz_veri");
  }

  const idxRef = n - 8;
  const refClose = closes[idxRef];
  const sonClose = closes[n - 1];
  if (refClose <= 0 || sonClose <= 0) {
    return bos("yetersiz_veri");
  }

  const seq = closes.slice(0, n - 7);
  const regLen = Math.min(365, seq.length);
  const regWindow = seq.slice(-regLen);
  const pred = logRegressionTarget(regWindow, 7);
  if (!pred) {
    return bos("yetersiz_veri");
  }

  const tahminYuzde7 = pred.yuzde;
  const gerceklesenYuzde7 = ((sonClose / refClose) - 1) * 100;
  const mutlakHataYuzde = Math.abs(tahminYuzde7 - gerceklesenYuzde7);
  const yonEslesiyor =
    (tahminYuzde7 >= 0 && gerceklesenYuzde7 >= 0) ||
    (tahminYuzde7 < 0 && gerceklesenYuzde7 < 0);

  return {
    coinId,
    symbol,
    rank,
    durum: "ok",
    tahminYuzde7,
    gerceklesenYuzde7,
    mutlakHataYuzde,
    yonEslesiyor,
    esikIcinde: null,
    referansTarih: utcDateKeyFromMs(candles[idxRef].timeMs),
    hedefTarih: utcDateKeyFromMs(candles[n - 1].timeMs),
    mumSayisi: n,
  };
}

export function satirlaraEsikUygula(
  satirlar: YediGunLogRegGeriTestSatir[],
  esikMutlakYuzde: number
): YediGunLogRegGeriTestSatir[] {
  return satirlar.map((s) => {
    if (s.durum !== "ok" || s.mutlakHataYuzde === null) return s;
    return {
      ...s,
      esikIcinde: s.mutlakHataYuzde <= esikMutlakYuzde,
    };
  });
}
