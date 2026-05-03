import { NextRequest, NextResponse } from "next/server";
import { fetchMarketPrices } from "@/lib/coingecko";

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") ?? "bitcoin";
  const days = req.nextUrl.searchParams.get("days") ?? "90";

  if (!/^[a-z0-9-]+$/.test(id)) {
    return NextResponse.json({ error: "Geçersiz coin id" }, { status: 400 });
  }

  try {
    const prices = await fetchMarketPrices(id, days);
    return NextResponse.json({ prices });
  } catch {
    return NextResponse.json(
      { error: "Fiyat verisi alınamadı" },
      { status: 502 }
    );
  }
}
