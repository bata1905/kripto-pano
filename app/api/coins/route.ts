import { NextRequest, NextResponse } from "next/server";
import { fetchTopCoinsMarkets } from "@/lib/coingecko";

export async function GET(req: NextRequest) {
  const limitRaw = req.nextUrl.searchParams.get("limit");
  const pageRaw = req.nextUrl.searchParams.get("page");
  const limit = limitRaw ? Number.parseInt(limitRaw, 10) : 150;
  const page = pageRaw ? Number.parseInt(pageRaw, 10) : 1;

  if (!Number.isFinite(limit) || !Number.isFinite(page)) {
    return NextResponse.json({ error: "Geçersiz limit veya page" }, { status: 400 });
  }

  try {
    const coins = await fetchTopCoinsMarkets(limit, page);
    return NextResponse.json({ coins, page, limit: coins.length });
  } catch {
    return NextResponse.json(
      { error: "CoinGecko coin listesi alınamadı" },
      { status: 502 }
    );
  }
}
