import { NextRequest, NextResponse } from "next/server";
import { getCoinDashboardData } from "@/lib/coin-dashboard";

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") ?? "bitcoin";
  const symbol = req.nextUrl.searchParams.get("symbol") ?? undefined;

  if (!/^[a-z0-9-]+$/.test(id)) {
    return NextResponse.json({ error: "Geçersiz coin id" }, { status: 400 });
  }
  if (
    symbol !== undefined &&
    symbol !== "" &&
    !/^[a-zA-Z0-9]{1,20}$/.test(symbol)
  ) {
    return NextResponse.json({ error: "Geçersiz symbol" }, { status: 400 });
  }

  try {
    const payload = await getCoinDashboardData(
      id,
      symbol && symbol.length > 0 ? symbol : null
    );
    return NextResponse.json(payload);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Bilinmeyen hata";
    if (msg.includes("Yetersiz")) {
      return NextResponse.json({ error: msg }, { status: 422 });
    }
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
