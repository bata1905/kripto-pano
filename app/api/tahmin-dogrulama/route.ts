import { NextRequest, NextResponse } from "next/server";
import { fetchOhlc, fetchTopCoinsMarkets } from "@/lib/coingecko";
import { parseOhlc } from "@/lib/ohlc";
import {
  satirlaraEsikUygula,
  yediGunLogRegGeriTest,
  type YediGunLogRegGeriTestSatir,
} from "@/lib/tahmin-dogrulama";

export const maxDuration = 60;

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

async function fetchSatir(
  coin: { id: string; symbol: string; market_cap_rank: number | null }
): Promise<YediGunLogRegGeriTestSatir> {
  try {
    const raw = await fetchOhlc(coin.id, "365");
    const candles = parseOhlc(raw);
    return yediGunLogRegGeriTest(
      candles,
      coin.id,
      coin.symbol,
      coin.market_cap_rank
    );
  } catch {
    return {
      coinId: coin.id,
      symbol: coin.symbol,
      rank: coin.market_cap_rank,
      durum: "fetch_hatasi",
      tahminYuzde7: null,
      gerceklesenYuzde7: null,
      mutlakHataYuzde: null,
      yonEslesiyor: null,
      esikIcinde: null,
      referansTarih: null,
      hedefTarih: null,
      mumSayisi: 0,
    };
  }
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const offsetParsed = Number.parseInt(sp.get("offset") ?? "0", 10);
  const limitParsed = Number.parseInt(sp.get("limit") ?? "50", 10);
  const topParsed = Number.parseInt(sp.get("top") ?? "200", 10);
  const esikParsed = Number.parseFloat(sp.get("esik") ?? "10");
  const offset = clamp(
    Number.isFinite(offsetParsed) ? offsetParsed : 0,
    0,
    249
  );
  const limit = clamp(Number.isFinite(limitParsed) ? limitParsed : 50, 1, 60);
  const esik = clamp(Number.isFinite(esikParsed) ? esikParsed : 10, 1, 50);
  const topN = clamp(Number.isFinite(topParsed) ? topParsed : 200, 10, 250);

  try {
    const allCoins = await fetchTopCoinsMarkets(topN, 1);
    const slice = allCoins.slice(offset, offset + limit);

    if (slice.length === 0) {
      return NextResponse.json({
        notTr:
          "Geri test: son tamamlanmış 7 günlük mum aralığında, referans günündeki seriyle log-regresyon 7g tahmini ile gerçekleşen kapanış getirisi karşılaştırılır.",
        metod: "log_reg_7g_vs_gerceklesen_7g",
        esikMutlakYuzde: esik,
        top: topN,
        offset,
        limit: 0,
        nextOffset: null,
        satirlar: [],
        ozetParti: {
          degerlendirilen: 0,
          veriTamam: 0,
          yetersiz: 0,
          istekHatasi: 0,
          yonEslesen: 0,
          esikIcinde: 0,
          mutlakHataOrt: null,
        },
      });
    }

    const concurrency = 5;
    const satirlar: YediGunLogRegGeriTestSatir[] = [];
    for (let i = 0; i < slice.length; i += concurrency) {
      const chunk = slice.slice(i, i + concurrency);
      const part = await Promise.all(chunk.map((c) => fetchSatir(c)));
      satirlar.push(...part);
      if (i + concurrency < slice.length) {
        await new Promise((r) => setTimeout(r, 120));
      }
    }

    const islenmis = satirlaraEsikUygula(satirlar, esik);
    const oklar = islenmis.filter((s) => s.durum === "ok");
    const yonEslesen = oklar.filter((s) => s.yonEslesiyor).length;
    const esikIcinde = oklar.filter((s) => s.esikIcinde).length;
    const mutlakToplam = oklar.reduce((a, s) => a + (s.mutlakHataYuzde ?? 0), 0);
    const mutlakOrt =
      oklar.length > 0 ? mutlakToplam / oklar.length : null;

    return NextResponse.json({
      notTr:
        "Geri test: son tamamlanmış 7 günlük mum aralığında, referans günündeki seriyle log-regresyon 7g tahmini ile gerçekleşen kapanış getirisi karşılaştırılır. Canlı ‘bir hafta sonra bak’ ile aynı metrik tanımıdır; veri gecikmeli olabilir.",
      metod: "log_reg_7g_vs_gerceklesen_7g",
      esikMutlakYuzde: esik,
      top: topN,
      offset,
      limit: slice.length,
      nextOffset: offset + slice.length < topN ? offset + slice.length : null,
      satirlar: islenmis,
      ozetParti: {
        degerlendirilen: islenmis.length,
        veriTamam: oklar.length,
        yetersiz: islenmis.filter((s) => s.durum === "yetersiz_veri").length,
        istekHatasi: islenmis.filter((s) => s.durum === "fetch_hatasi").length,
        yonEslesen,
        esikIcinde,
        mutlakHataOrt: mutlakOrt,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Coin listesi veya OHLC alınamadı" },
      { status: 502 }
    );
  }
}
