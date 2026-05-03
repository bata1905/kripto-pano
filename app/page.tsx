"use client";

import { CandleChart } from "@/components/CandleChart";
import { COINS, type CoinId } from "@/lib/coins";
import type { CcNewsItem } from "@/lib/cryptocompare-news";
import type { TechnicalAnalysis } from "@/lib/indicators";
import type { CoinGeckoCandle } from "@/lib/ohlc";
import type { RssHeadline } from "@/lib/rss-opinion";
import { useCallback, useMemo, useState } from "react";

function fmt(n: number | null, digits = 2): string {
  if (n === null || Number.isNaN(n)) return "—";
  return n.toFixed(digits);
}

function fmtPct(n: number | null): string {
  if (n === null || Number.isNaN(n)) return "—";
  const s = n > 0 ? "+" : "";
  return `${s}${n.toFixed(2)}%`;
}

export default function Home() {
  const [coinId, setCoinId] = useState<CoinId>("bitcoin");
  const coinLabel = useMemo(
    () => COINS.find((c) => c.id === coinId)?.label ?? coinId,
    [coinId]
  );

  const [ohlc, setOhlc] = useState<CoinGeckoCandle[]>([]);
  const [analysis, setAnalysis] = useState<TechnicalAnalysis | null>(null);
  const [newsGlobal, setNewsGlobal] = useState<CcNewsItem[]>([]);
  const [newsCoin, setNewsCoin] = useState<CcNewsItem[]>([]);
  const [opinionRss, setOpinionRss] = useState<RssHeadline[]>([]);
  const [dashWarnings, setDashWarnings] = useState<string[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [aiBrief, setAiBrief] = useState<string | null>(null);
  const [aiProvider, setAiProvider] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setAnalysis(null);
    setOhlc([]);
    setNewsGlobal([]);
    setNewsCoin([]);
    setOpinionRss([]);
    setDashWarnings([]);
    setAiBrief(null);
    setAiProvider(null);
    setAiError(null);
    try {
      const res = await fetch(
        `/api/coin-dashboard?id=${encodeURIComponent(coinId)}`
      );
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Veri alınamadı");
      setOhlc(j.ohlc ?? []);
      setAnalysis(j.analysis ?? null);
      setNewsGlobal(j.newsGlobal ?? []);
      setNewsCoin(j.newsCoin ?? []);
      setOpinionRss(j.opinionRss ?? []);
      setDashWarnings(Array.isArray(j.warnings) ? j.warnings : []);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Hata");
    } finally {
      setLoading(false);
    }
  }, [coinId]);

  const runAiBrief = useCallback(async () => {
    setAiLoading(true);
    setAiError(null);
    setAiBrief(null);
    setAiProvider(null);
    try {
      const res = await fetch("/api/ai-brief", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ coinId }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "AI yanıt vermedi");
      setAiBrief(typeof j.brief === "string" ? j.brief : null);
      setAiProvider(typeof j.provider === "string" ? j.provider : null);
    } catch (e) {
      setAiError(e instanceof Error ? e.message : "Hata");
    } finally {
      setAiLoading(false);
    }
  }, [coinId]);

  return (
    <div className="min-h-full flex flex-col bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 px-4 py-6 sm:px-8">
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Gerçek veri · haberler · AI özet
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-zinc-400">
          OHLC ve göstergeler{" "}
          <a
            href="https://www.coingecko.com/en/api"
            className="text-cyan-400 underline-offset-2 hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            CoinGecko
          </a>
          ; genel ve coin haberleri{" "}
          <a
            href="https://min-api.cryptocompare.com/"
            className="text-cyan-400 underline-offset-2 hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            CryptoCompare
          </a>
          ; medya başlıkları kamusal RSS. AI özet: ücretsiz kotayla{" "}
          <a
            href="https://aistudio.google.com/apikey"
            className="text-cyan-400 underline-offset-2 hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            Gemini
          </a>{" "}
          veya{" "}
          <a
            href="https://www.anthropic.com/api"
            className="text-cyan-400 underline-offset-2 hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            Claude
          </a>
          . Yatırım tavsiyesi değildir.
        </p>
      </header>

      <main className="flex flex-1 flex-col gap-8 px-4 py-8 sm:px-8">
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <label className="flex flex-col gap-2 text-sm text-zinc-400">
            Coin
            <select
              value={coinId}
              onChange={(e) => {
                setCoinId(e.target.value as CoinId);
                setOhlc([]);
                setAnalysis(null);
                setNewsGlobal([]);
                setNewsCoin([]);
                setOpinionRss([]);
                setDashWarnings([]);
                setAiBrief(null);
                setAiProvider(null);
                setAiError(null);
                setLoadError(null);
              }}
              className="w-full max-w-xs rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-100 sm:w-72"
            >
              {COINS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-medium text-zinc-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            {loading ? "Yükleniyor…" : "Veri + haberleri yükle"}
          </button>
        </section>

        {loadError && (
          <p className="text-sm text-red-400">{loadError}</p>
        )}

        {dashWarnings.length > 0 && (
          <ul className="list-inside list-disc text-sm text-amber-200/90">
            {dashWarnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        )}

        {ohlc.length > 0 && (
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-medium text-zinc-300">
                OHLC mumları (USD, ~90 gün, CoinGecko günlük granülarite)
              </h2>
              <span className="text-xs text-zinc-500">{coinLabel}</span>
            </div>
            <CandleChart ohlc={ohlc} className="w-full" />
          </section>
        )}

        {analysis && (
          <section className="space-y-6">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
              <h2 className="text-sm font-medium uppercase tracking-wide text-zinc-500">
                Gerçekleşmiş getiri (kapanış)
              </h2>
              <dl className="mt-4 grid gap-4 sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-zinc-500">7 gün</dt>
                  <dd className="font-mono text-lg text-white">
                    {fmtPct(analysis.getiriYuzde_7g)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500">30 gün</dt>
                  <dd className="font-mono text-lg text-white">
                    {fmtPct(analysis.getiriYuzde_30g)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-zinc-500">Tüm pencere</dt>
                  <dd className="font-mono text-lg text-white">
                    {fmtPct(analysis.getiriYuzde_tumPencere)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
                <h2 className="text-sm font-medium uppercase tracking-wide text-zinc-500">
                  Göstergeler
                </h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between gap-4 border-b border-zinc-800/80 py-2">
                    <dt className="text-zinc-500">Son kapanış</dt>
                    <dd className="font-mono text-cyan-300">
                      ${fmt(analysis.sonKapanis, 2)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-zinc-800/80 py-2">
                    <dt className="text-zinc-500">RSI (14, Wilder)</dt>
                    <dd className="font-mono text-white">
                      {fmt(analysis.rsi14, 2)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-zinc-800/80 py-2">
                    <dt className="text-zinc-500">SMA 20 / SMA 50</dt>
                    <dd className="font-mono text-white">
                      {fmt(analysis.sma20)} / {fmt(analysis.sma50)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-zinc-800/80 py-2">
                    <dt className="text-zinc-500">Fiyat &gt; SMA20 / SMA50</dt>
                    <dd className="text-white">
                      {analysis.sma20Uzerinde === null
                        ? "—"
                        : analysis.sma20Uzerinde
                          ? "Evet"
                          : "Hayır"}
                      {" / "}
                      {analysis.sma50Uzerinde === null
                        ? "—"
                        : analysis.sma50Uzerinde
                          ? "Evet"
                          : "Hayır"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-zinc-800/80 py-2">
                    <dt className="text-zinc-500">MACD / sinyal / hist</dt>
                    <dd className="font-mono text-right text-white">
                      {fmt(analysis.macdCizgisi, 4)} /{" "}
                      {fmt(analysis.macdSinyal, 4)} /{" "}
                      {fmt(analysis.macdHistogram, 4)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-zinc-800/80 py-2">
                    <dt className="text-zinc-500">Bollinger (20, 2σ)</dt>
                    <dd className="font-mono text-right text-xs text-white sm:text-sm">
                      Alt {fmt(analysis.bollingerAlt)} · Orta{" "}
                      {fmt(analysis.bollingerOrta)} · Üst{" "}
                      {fmt(analysis.bollingerUst)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2">
                    <dt className="text-zinc-500">Bant içi konum (−1…+1)</dt>
                    <dd className="font-mono text-white">
                      {fmt(analysis.bollingerKonum, 3)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
                <h2 className="text-sm font-medium uppercase tracking-wide text-zinc-500">
                  Volatilite ve aralık
                </h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between gap-4 border-b border-zinc-800/80 py-2">
                    <dt className="text-zinc-500">Dönem min / max kapanış</dt>
                    <dd className="font-mono text-right text-white">
                      ${fmt(analysis.donemEnDusukKapanis)} / $
                      {fmt(analysis.donemEnYuksekKapanis)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-zinc-800/80 py-2">
                    <dt className="text-zinc-500">ATR (14, Wilder)</dt>
                    <dd className="font-mono text-white">
                      ${fmt(analysis.atr14, 2)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-zinc-800/80 py-2">
                    <dt className="text-zinc-500">ATR / fiyat (göreli)</dt>
                    <dd className="font-mono text-white">
                      {analysis.atr14Goreli === null
                        ? "—"
                        : `${(analysis.atr14Goreli * 100).toFixed(2)}%`}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2">
                    <dt className="text-zinc-500">
                      Getiri oynaklığı (yıllık, son 20 gün)
                    </dt>
                    <dd className="font-mono text-white">
                      {fmt(analysis.volatiliteYillikYuzde, 1)}%
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="rounded-xl border border-amber-900/40 bg-amber-950/30 p-6">
              <h2 className="text-sm font-medium text-amber-200/90">
                İstatistiksel izdüşüm (fiyat tahmini değil)
              </h2>
              <p className="mt-2 text-sm text-amber-100/70">
                Son {analysis.regresyonKullanilanGun} günün log fiyatına doğrusal
                regresyon uyduruldu; aynı eğimin 30 gün ileri uzatılmasıyla elde
                edilen yüzde hareket. Piyasa doğrusal değildir; yalnızca
                matematiksel özet.
              </p>
              <p className="mt-4 font-mono text-2xl text-amber-100">
                {fmtPct(analysis.regresyon30GunIzdusumYuzde)}
              </p>
            </div>

            <p className="text-xs text-zinc-600">
              Veri kaynağı: {analysis.veriKaynagi}. Son mum (UTC):{" "}
              {analysis.sonMumZamani}. Mum sayısı: {analysis.mumSayisi}.
            </p>
          </section>
        )}

        {(newsCoin.length > 0 ||
          newsGlobal.length > 0 ||
          opinionRss.length > 0) && (
          <section className="space-y-8">
            <h2 className="text-lg font-medium text-white">Haber akışı</h2>

            {newsCoin.length > 0 && (
              <div className="rounded-xl border border-violet-900/40 bg-violet-950/20 p-6">
                <h3 className="text-sm font-medium uppercase tracking-wide text-violet-300/90">
                  {coinLabel} ile ilgili haberler (CryptoCompare)
                </h3>
                <ul className="mt-4 space-y-3 text-sm">
                  {newsCoin.map((n, i) => (
                    <li key={`${n.url}-${i}`} className="text-zinc-300">
                      <a
                        href={n.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-cyan-400 hover:underline"
                      >
                        {n.title}
                      </a>
                      <span className="ml-2 text-xs text-zinc-500">
                        {n.source}
                        {n.publishedOn
                          ? ` · ${new Date(n.publishedOn * 1000).toLocaleString("tr-TR")}`
                          : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-2">
              {newsGlobal.length > 0 && (
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
                  <h3 className="text-sm font-medium uppercase tracking-wide text-zinc-500">
                    Genel kripto haberleri
                  </h3>
                  <ul className="mt-4 max-h-[28rem] space-y-2 overflow-y-auto text-sm">
                    {newsGlobal.map((n, i) => (
                      <li key={`g-${n.url}-${i}`}>
                        <a
                          href={n.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-cyan-400 hover:underline"
                        >
                          {n.title}
                        </a>
                        <span className="block text-xs text-zinc-500">
                          {n.source}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {opinionRss.length > 0 && (
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
                  <h3 className="text-sm font-medium uppercase tracking-wide text-zinc-500">
                    Önde gelen medya başlıkları (RSS)
                  </h3>
                  <p className="mt-1 text-xs text-zinc-600">
                    CoinDesk, Cointelegraph, Decrypt — yorum ve analiz haberleri
                    kamuya açık akışlardan.
                  </p>
                  <ul className="mt-4 max-h-[28rem] space-y-2 overflow-y-auto text-sm">
                    {opinionRss.map((r, i) => (
                      <li key={`r-${r.link}-${i}`}>
                        <a
                          href={r.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-cyan-400 hover:underline"
                        >
                          {r.title}
                        </a>
                        <span className="block text-xs text-zinc-500">
                          {r.feedLabel}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}

        {analysis && (
          <section className="rounded-xl border border-zinc-700 bg-zinc-900/40 p-6">
            <h2 className="text-lg font-medium text-white">AI özet</h2>
            <p className="mt-2 text-sm text-zinc-400">
              Teknik tablo + haber başlıklarından Türkçe özet. Ücretsiz seçenek:{" "}
              <code className="rounded bg-zinc-800 px-1 text-xs text-zinc-300">
                GEMINI_API_KEY
              </code>{" "}
              (
              <a
                href="https://aistudio.google.com/apikey"
                className="text-cyan-400 underline-offset-2 hover:underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                Google AI Studio
              </a>
              ). İsterseniz{" "}
              <code className="rounded bg-zinc-800 px-1 text-xs text-zinc-300">
                ANTHROPIC_API_KEY
              </code>{" "}
              (Claude) — ikisi varsa önce Claude kullanılır; yalnızca Gemini
              kullanmak için Anthropic anahtarını koymayın. Dosya:{" "}
              <code className="rounded bg-zinc-800 px-1 text-xs text-zinc-300">
                web/.env.local
              </code>
              .
            </p>
            <button
              type="button"
              onClick={runAiBrief}
              disabled={aiLoading}
              className="mt-4 rounded-lg border border-violet-500/60 bg-violet-950/40 px-4 py-2 text-sm font-medium text-violet-100 hover:bg-violet-900/50 disabled:opacity-50"
            >
              {aiLoading ? "AI yazıyor…" : "AI özet üret"}
            </button>
            {aiProvider && (
              <p className="mt-2 text-xs text-zinc-500">
                Sağlayıcı:{" "}
                {aiProvider === "gemini"
                  ? "Google Gemini"
                  : aiProvider === "claude"
                    ? "Anthropic Claude"
                    : aiProvider}
              </p>
            )}
            {aiError && (
              <p className="mt-3 text-sm text-red-400">{aiError}</p>
            )}
            {aiBrief && (
              <div className="mt-6 whitespace-pre-wrap rounded-lg border border-zinc-800 bg-zinc-950/80 p-4 text-sm leading-relaxed text-zinc-200">
                {aiBrief}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
