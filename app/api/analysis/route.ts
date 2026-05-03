import { NextRequest, NextResponse } from "next/server";
import { fetchOhlc } from "@/lib/coingecko";
import { buildTechnicalAnalysis } from "@/lib/indicators";
import { parseOhlc, type CoinGeckoCandle } from "@/lib/ohlc";

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") ?? "bitcoin";
  const days = req.nextUrl.searchParams.get("days") ?? "365";

  if (!/^[a-z0-9-]+$/.test(id)) {
    return NextResponse.json({ error: "Geçersiz coin id" }, { status: 400 });
  }

  let raw: CoinGeckoCandle[];
  try {
    raw = await fetchOhlc(id, days);
  } catch {
    return NextResponse.json(
      { error: "OHLC verisi alınamadı" },
      { status: 502 }
    );
  }

  const candles = parseOhlc(raw);
  if (candles.length < 2) {
    return NextResponse.json(
      { error: "Yetersiz mum verisi" },
      { status: 422 }
    );
  }

  const analysis = buildTechnicalAnalysis(candles);
  return NextResponse.json({
    coinId: id,
    analysis,
    ohlc: raw,
  });
}
