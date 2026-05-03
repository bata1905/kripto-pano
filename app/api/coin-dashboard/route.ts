import { NextRequest, NextResponse } from "next/server";
import { getCoinDashboardData } from "@/lib/coin-dashboard";

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") ?? "bitcoin";

  if (!/^[a-z0-9-]+$/.test(id)) {
    return NextResponse.json({ error: "Geçersiz coin id" }, { status: 400 });
  }

  try {
    const payload = await getCoinDashboardData(id);
    return NextResponse.json(payload);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Bilinmeyen hata";
    if (msg.includes("Yetersiz")) {
      return NextResponse.json({ error: msg }, { status: 422 });
    }
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
