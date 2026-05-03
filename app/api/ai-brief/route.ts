import { NextRequest, NextResponse } from "next/server";
import { buildAiBriefPrompt } from "@/lib/ai-brief-prompt";
import { claudeMessagesText } from "@/lib/claude";
import { getCoinDashboardData } from "@/lib/coin-dashboard";
import { geminiGenerateText } from "@/lib/gemini";

export async function POST(req: NextRequest) {
  let coinId = "bitcoin";
  let symbol: string | undefined;
  try {
    const body = (await req.json()) as { coinId?: string; symbol?: string };
    coinId = body.coinId?.trim() || "bitcoin";
    symbol = body.symbol?.trim();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON" }, { status: 400 });
  }

  if (!/^[a-z0-9-]+$/.test(coinId)) {
    return NextResponse.json({ error: "Geçersiz coin id" }, { status: 400 });
  }
  if (symbol && !/^[a-zA-Z0-9]{1,20}$/.test(symbol)) {
    return NextResponse.json({ error: "Geçersiz symbol" }, { status: 400 });
  }

  let data: Awaited<ReturnType<typeof getCoinDashboardData>>;
  try {
    data = await getCoinDashboardData(coinId, symbol ?? null);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Veri alınamadı";
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  const { system, user } = buildAiBriefPrompt(data);
  const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY?.trim());
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());

  if (!hasAnthropic && !hasGemini) {
    const onVercel = Boolean(process.env.VERCEL);
    return NextResponse.json(
      {
        error: "AI özeti için GEMINI_API_KEY veya ANTHROPIC_API_KEY gerekli.",
        setupHint: onVercel ? "vercel" : "local",
        setupDetail: onVercel
          ? "Vercel: Proje → Settings → Environment Variables → GEMINI_API_KEY ekleyin → Deployments → son sürümü Redeploy edin."
          : "Yerel: web/.env.local içine GEMINI_API_KEY ekleyin: https://aistudio.google.com/apikey",
      },
      { status: 501 }
    );
  }

  try {
    if (hasAnthropic) {
      const brief = await claudeMessagesText({
        system,
        user,
        maxTokens: 2500,
      });
      return NextResponse.json({
        brief,
        provider: "claude",
        warnings: data.warnings,
      });
    }

    const brief = await geminiGenerateText({
      system,
      user,
      maxTokens: 2500,
    });
    return NextResponse.json({
      brief,
      provider: "gemini",
      warnings: data.warnings,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "AI hatası";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
