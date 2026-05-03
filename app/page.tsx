"use client";

import { CandleChart } from "@/components/CandleChart";
import type { TopCoinRow } from "@/lib/coingecko";
import type {
  DisFaktorler,
  GunlukOhlcvBar,
  IngilizceTeknikOzellikler,
} from "@/lib/coin-dashboard";
import type { CcNewsItem } from "@/lib/cryptocompare-news";
import type { TechnicalAnalysis } from "@/lib/indicators";
import type { CoinGeckoCandle } from "@/lib/ohlc";
import type { RssHeadline } from "@/lib/rss-opinion";
import { SITE_NAME } from "@/lib/site-brand";
import type { YediGunLogRegGeriTestSatir } from "@/lib/tahmin-dogrulama";
import { useCallback, useEffect, useMemo, useState } from "react";

function fmt(n: number | null, digits = 2): string {
  if (n === null || Number.isNaN(n)) return "—";
  return n.toFixed(digits);
}

function fmtPct(n: number | null): string {
  if (n === null || Number.isNaN(n)) return "—";
  const s = n > 0 ? "+" : "";
  return `${s}${n.toFixed(2)}%`;
}

function fmtVol(n: number | null): string {
  if (n === null || Number.isNaN(n)) return "—";
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(2)}K`;
  return n.toFixed(0);
}

const FALLBACK_COINS: TopCoinRow[] = [
  { id: "bitcoin", symbol: "btc", name: "Bitcoin", market_cap_rank: 1 },
];

export default function Home() {
  const [coinOptions, setCoinOptions] = useState<TopCoinRow[]>(FALLBACK_COINS);
  const [coinsListError, setCoinsListError] = useState<string | null>(null);
  const [coinId, setCoinId] = useState("bitcoin");
  const [newsSymbol, setNewsSymbol] = useState("btc");

  const coinLabel = useMemo(() => {
    const c = coinOptions.find((x) => x.id === coinId);
    if (!c) return coinId;
    return `${c.name} (${c.symbol.toUpperCase()})`;
  }, [coinId, coinOptions]);

  const [ohlc, setOhlc] = useState<CoinGeckoCandle[]>([]);
  const [ohlcvGunluk, setOhlcvGunluk] = useState<GunlukOhlcvBar[]>([]);
  const [teknikEn, setTeknikEn] =
    useState<IngilizceTeknikOzellikler | null>(null);
  const [disFaktorler, setDisFaktorler] = useState<DisFaktorler | null>(null);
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

  const [sekme, setSekme] = useState<"panel" | "dogrulama">("panel");
  const [dogrulLoading, setDogrulLoading] = useState(false);
  const [dogrulError, setDogrulError] = useState<string | null>(null);
  const [dogrulRows, setDogrulRows] = useState<YediGunLogRegGeriTestSatir[]>(
    []
  );
  const [dogrulNot, setDogrulNot] = useState<string | null>(null);

  const dogrulOzet = useMemo(() => {
    const ok = dogrulRows.filter((s) => s.durum === "ok");
    const mutlakToplam = ok.reduce((a, s) => a + (s.mutlakHataYuzde ?? 0), 0);
    return {
      toplam: dogrulRows.length,
      veriTamam: ok.length,
      yonEslesen: ok.filter((s) => s.yonEslesiyor).length,
      esikIcinde: ok.filter((s) => s.esikIcinde === true).length,
      mutlakOrt: ok.length > 0 ? mutlakToplam / ok.length : null,
      yetersiz: dogrulRows.filter((s) => s.durum === "yetersiz_veri").length,
      fetchHata: dogrulRows.filter((s) => s.durum === "fetch_hatasi").length,
    };
  }, [dogrulRows]);

  const runDogrulama200 = useCallback(async () => {
    setDogrulLoading(true);
    setDogrulError(null);
    setDogrulRows([]);
    setDogrulNot(null);
    const all: YediGunLogRegGeriTestSatir[] = [];
    const top = 200;
    const batch = 50;
    let offset = 0;
    try {
      while (offset < top) {
        const res = await fetch(
          `/api/tahmin-dogrulama?offset=${offset}&limit=${batch}&top=${top}&esik=10`
        );
        const j = (await res.json()) as {
          satirlar?: YediGunLogRegGeriTestSatir[];
          nextOffset?: number | null;
          notTr?: string;
          error?: string;
        };
        if (!res.ok) throw new Error(j.error ?? "İstek başarısız");
        if (offset === 0 && typeof j.notTr === "string") {
          setDogrulNot(j.notTr);
        }
        const rows = j.satirlar ?? [];
        if (rows.length === 0) break;
        all.push(...rows);
        if (j.nextOffset == null) break;
        offset = j.nextOffset;
      }
      setDogrulRows(all);
    } catch (e) {
      setDogrulError(e instanceof Error ? e.message : "Hata");
    } finally {
      setDogrulLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/coins?limit=200");
        const j = (await res.json()) as { coins?: TopCoinRow[]; error?: string };
        if (cancelled) return;
        if (!res.ok) {
          setCoinsListError(j.error ?? "Coin listesi alınamadı");
          return;
        }
        if (Array.isArray(j.coins) && j.coins.length > 0) {
          setCoinOptions(j.coins);
          setCoinsListError(null);
          const row = j.coins.find((c) => c.id === coinId);
          if (row) setNewsSymbol(row.symbol);
          else {
            const first = j.coins[0];
            setCoinId(first.id);
            setNewsSymbol(first.symbol);
          }
        }
      } catch {
        if (!cancelled) {
          setCoinsListError("Coin listesi yüklenemedi (ağ).");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setAnalysis(null);
    setOhlc([]);
    setOhlcvGunluk([]);
    setTeknikEn(null);
    setDisFaktorler(null);
    setNewsGlobal([]);
    setNewsCoin([]);
    setOpinionRss([]);
    setDashWarnings([]);
    setAiBrief(null);
    setAiProvider(null);
    setAiError(null);
    try {
      const q = new URLSearchParams({
        id: coinId,
        symbol: newsSymbol,
      });
      const res = await fetch(`/api/coin-dashboard?${q.toString()}`);
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Veri alınamadı");
      setOhlc(j.ohlc ?? []);
      setOhlcvGunluk(Array.isArray(j.ohlcvGunluk) ? j.ohlcvGunluk : []);
      setTeknikEn(j.teknikOzellikIngilizce ?? null);
      setDisFaktorler(j.disFaktorler ?? null);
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
  }, [coinId, newsSymbol]);

  const [linkCopied, setLinkCopied] = useState(false);

  const copyPaylasLinki = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2200);
    } catch {
      /* tarayıcı izni yoksa sessiz */
    }
  }, []);

  const runAiBrief = useCallback(async () => {
    setAiLoading(true);
    setAiError(null);
    setAiBrief(null);
    setAiProvider(null);
    try {
      const res = await fetch("/api/ai-brief", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ coinId, symbol: newsSymbol }),
      });
      const j = await res.json();
      if (!res.ok) {
        const base = typeof j.error === "string" ? j.error : "AI yanıt vermedi";
        const detail =
          typeof j.setupDetail === "string" ? j.setupDetail.trim() : "";
        throw new Error(detail ? `${base}\n\n${detail}` : base);
      }
      setAiBrief(typeof j.brief === "string" ? j.brief : null);
      setAiProvider(typeof j.provider === "string" ? j.provider : null);
    } catch (e) {
      setAiError(e instanceof Error ? e.message : "Hata");
    } finally {
      setAiLoading(false);
    }
  }, [coinId, newsSymbol]);

  return (
    <div className="min-h-full flex flex-col bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 px-4 py-6 sm:px-8">
        <p className="text-xs font-medium uppercase tracking-wider text-cyan-500/90">
          Arkadaşlarınla paylaş · kayıt yok · ücret yok
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          {SITE_NAME}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-400">
          CoinGecko mumları, göstergeler, swing/kanal, bootstrap senaryoları,
          log-regresyon, 200 coin geri testi; haberler ve isteğe bağlı AI özet.
          Bağlantıyı göndermen yeterli — yatırım tavsiyesi değildir.
        </p>
        <nav
          className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
          aria-label="Bölümler"
        >
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSekme("panel")}
              className={`rounded-lg px-4 py-2 text-sm font-medium ${
                sekme === "panel"
                  ? "bg-cyan-600 text-white"
                  : "border border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              Panel
            </button>
            <button
              type="button"
              onClick={() => setSekme("dogrulama")}
              className={`rounded-lg px-4 py-2 text-sm font-medium ${
                sekme === "dogrulama"
                  ? "bg-cyan-600 text-white"
                  : "border border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              Tahmin geri testi (200 coin)
            </button>
          </div>
          <button
            type="button"
            onClick={copyPaylasLinki}
            className="rounded-lg border border-zinc-600 bg-zinc-800/80 px-4 py-2 text-sm font-medium text-zinc-100 hover:bg-zinc-700"
          >
            {linkCopied ? "Link panoya kopyalandı" : "Paylaşmak için linki kopyala"}
          </button>
        </nav>
      </header>

      <main className="flex flex-1 flex-col gap-8 px-4 py-8 sm:px-8">
        {sekme === "dogrulama" ? (
          <section className="space-y-6">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
              <h2 className="text-lg font-medium text-white">
                7 günlük log-regresyon — geçmişe dönük kontrol
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                Her coin için son mumdan <strong>7 gün önceki</strong> kapanışa
                kadar olan seriyle (paneldekiyle aynı mantık, en fazla 365 gün)
                7 günlük tahmin üretilir; gerçekleşen değer, o referanstan{" "}
                <strong>bugüne (son kapanışa)</strong> kadar olan gerçek
                getiridir. Böylece gerçek zamanlı “bir hafta bekle” yerine son
                tamamlanmış 7 günlük pencerede modeli ölçersin. CoinGecko kotası
                nedeniyle tarama{" "}
                <span className="text-zinc-300">50’şer coin</span> partiler
                halinde gider (yaklaşık birkaç dakika sürebilir).
              </p>
              <p className="mt-2 text-xs text-zinc-500">
                <strong>Yakınlık:</strong> varsayılan eşik{" "}
                <code className="text-zinc-400">|tahmin − gerçek| ≤ %10</code>
                ; ayrıca <strong>yön</strong> (ikisinin de işareti aynı mı)
                sayılır. Yatırım tavsiyesi değildir.
              </p>
              {dogrulNot && (
                <p className="mt-4 text-xs leading-relaxed text-zinc-500">
                  {dogrulNot}
                </p>
              )}
              <button
                type="button"
                onClick={runDogrulama200}
                disabled={dogrulLoading}
                className="mt-5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-zinc-950 hover:bg-amber-500 disabled:opacity-50"
              >
                {dogrulLoading
                  ? "Taranıyor… (CoinGecko, biraz bekleyin)"
                  : "200 coin tara"}
              </button>
              {dogrulError && (
                <p className="mt-3 text-sm text-red-400">{dogrulError}</p>
              )}
            </div>

            {dogrulRows.length > 0 && (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-4">
                    <p className="text-xs uppercase text-zinc-500">
                      Değerlendirilen
                    </p>
                    <p className="mt-1 font-mono text-2xl text-white">
                      {dogrulOzet.toplam}
                    </p>
                  </div>
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-4">
                    <p className="text-xs uppercase text-zinc-500">
                      Yön eşleşti
                    </p>
                    <p className="mt-1 font-mono text-2xl text-emerald-300">
                      {dogrulOzet.yonEslesen}{" "}
                      <span className="text-sm text-zinc-500">
                        / {dogrulOzet.veriTamam} veri tamam
                      </span>
                    </p>
                  </div>
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-4">
                    <p className="text-xs uppercase text-zinc-500">
                      |Hata| ≤ %10
                    </p>
                    <p className="mt-1 font-mono text-2xl text-cyan-300">
                      {dogrulOzet.esikIcinde}{" "}
                      <span className="text-sm text-zinc-500">
                        / {dogrulOzet.veriTamam}
                      </span>
                    </p>
                  </div>
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-4">
                    <p className="text-xs uppercase text-zinc-500">
                      Ort. mutlak hata %
                    </p>
                    <p className="mt-1 font-mono text-2xl text-zinc-200">
                      {dogrulOzet.mutlakOrt != null
                        ? dogrulOzet.mutlakOrt.toFixed(2)
                        : "—"}
                    </p>
                    <p className="mt-1 text-xs text-zinc-600">
                      Yetersiz veri: {dogrulOzet.yetersiz} · API:{" "}
                      {dogrulOzet.fetchHata}
                    </p>
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-zinc-800">
                  <div className="max-h-[min(70vh,560px)] overflow-auto">
                    <table className="w-full min-w-[720px] text-left text-sm">
                      <thead className="sticky top-0 z-10 border-b border-zinc-800 bg-zinc-950/95 text-xs uppercase text-zinc-500">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">Coin</th>
                          <th className="px-3 py-2">Durum</th>
                          <th className="px-3 py-2">Tahmin %</th>
                          <th className="px-3 py-2">Gerçek %</th>
                          <th className="px-3 py-2">|Hata|</th>
                          <th className="px-3 py-2">Yön</th>
                          <th className="px-3 py-2">≤%10</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono text-zinc-300">
                        {dogrulRows.map((r) => (
                          <tr
                            key={r.coinId}
                            className="border-b border-zinc-800/60 hover:bg-zinc-900/40"
                          >
                            <td className="px-3 py-2 text-zinc-500">
                              {r.rank ?? "—"}
                            </td>
                            <td className="px-3 py-2 text-zinc-100">
                              {r.symbol.toUpperCase()}
                              <span className="ml-1 text-xs text-zinc-600">
                                {r.coinId}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-xs">
                              {r.durum === "ok"
                                ? "ok"
                                : r.durum === "fetch_hatasi"
                                  ? "API"
                                  : "veri"}
                            </td>
                            <td className="px-3 py-2">
                              {fmtPct(r.tahminYuzde7)}
                            </td>
                            <td className="px-3 py-2">
                              {fmtPct(r.gerceklesenYuzde7)}
                            </td>
                            <td className="px-3 py-2">
                              {r.mutlakHataYuzde != null
                                ? `${r.mutlakHataYuzde.toFixed(2)}%`
                                : "—"}
                            </td>
                            <td className="px-3 py-2">
                              {r.yonEslesiyor === true
                                ? "Evet"
                                : r.yonEslesiyor === false
                                  ? "Hayır"
                                  : "—"}
                            </td>
                            <td className="px-3 py-2">
                              {r.esikIcinde === true
                                ? "Evet"
                                : r.esikIcinde === false
                                  ? "Hayır"
                                  : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </section>
        ) : (
          <>
        <section className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end">
          <label className="flex min-w-0 flex-1 flex-col gap-2 text-sm text-zinc-400 sm:max-w-md">
            Coin (CoinGecko, piyasa değeri sırası)
            <select
              value={coinId}
              onChange={(e) => {
                const opt = e.target.selectedOptions[0];
                const sym = opt?.getAttribute("data-symbol") ?? "";
                setCoinId(e.target.value);
                setNewsSymbol(sym);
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
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-100"
            >
              {coinOptions.map((c) => (
                <option
                  key={c.id}
                  value={c.id}
                  data-symbol={c.symbol}
                >
                  {c.market_cap_rank != null ? `#${c.market_cap_rank} ` : ""}
                  {c.name} ({c.symbol.toUpperCase()})
                </option>
              ))}
            </select>
            {coinsListError && (
              <span className="text-xs text-amber-600/90">{coinsListError}</span>
            )}
          </label>
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-medium text-zinc-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            {loading ? "Yükleniyor…" : "Yükle"}
          </button>
        </section>

        {loadError && (
          <p className="text-sm text-red-400">{loadError}</p>
        )}

        {dashWarnings.length > 0 && (
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 px-4 py-3 text-sm text-zinc-500">
            {dashWarnings.join(" ")}
          </div>
        )}

        {ohlc.length > 0 && (
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-medium text-zinc-300">
                OHLC mumları (USD, ~365 gün, CoinGecko günlük granülarite)
              </h2>
              <span className="text-xs text-zinc-500">{coinLabel}</span>
            </div>
            <CandleChart ohlc={ohlc} className="w-full" />
          </section>
        )}

        {teknikEn && disFaktorler && ohlcvGunluk.length > 0 && (
          <section className="rounded-xl border border-zinc-700/60 bg-zinc-900/40 p-6">
            <h2 className="text-sm font-medium uppercase tracking-wide text-zinc-400">
              OHLCV + teknik (İngilizce alan adları) + dış faktörler
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-zinc-500">
              <code className="text-zinc-400">volume</code> CoinGecko{" "}
              <code className="text-zinc-400">market_chart</code> ile günlük
              UTC tarihine göre eşlenir.{" "}
              <code className="text-zinc-400">rsi</code> = RSI(14),{" "}
              <code className="text-zinc-400">macd</code> = MACD çizgisi,{" "}
              <code className="text-zinc-400">volatility</code> = son ~20 gün
              log-getiri üzerinden yıllıklandırılmış %.
            </p>

            <h3 className="mt-6 text-xs font-medium uppercase text-zinc-500">
              Son gün — temel fiyat verileri
            </h3>
            {(() => {
              const b = ohlcvGunluk[ohlcvGunluk.length - 1];
              return (
                <div className="mt-2 overflow-x-auto rounded-lg border border-zinc-800">
                  <table className="w-full min-w-[640px] text-left text-xs sm:text-sm">
                    <thead className="border-b border-zinc-800 text-zinc-500">
                      <tr>
                        <th className="px-3 py-2 font-medium">date</th>
                        <th className="px-3 py-2 font-medium">open</th>
                        <th className="px-3 py-2 font-medium">high</th>
                        <th className="px-3 py-2 font-medium">low</th>
                        <th className="px-3 py-2 font-medium">close</th>
                        <th className="px-3 py-2 font-medium">volume</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono text-zinc-200">
                      <tr>
                        <td className="px-3 py-2">{b.date}</td>
                        <td className="px-3 py-2">${fmt(b.open, 2)}</td>
                        <td className="px-3 py-2">${fmt(b.high, 2)}</td>
                        <td className="px-3 py-2">${fmt(b.low, 2)}</td>
                        <td className="px-3 py-2">${fmt(b.close, 2)}</td>
                        <td className="px-3 py-2 text-zinc-400">
                          {fmtVol(b.volume)} USD
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              );
            })()}

            <h3 className="mt-6 text-xs font-medium uppercase text-zinc-500">
              Son 7 gün (özet)
            </h3>
            <div className="mt-2 max-h-48 overflow-y-auto overflow-x-auto rounded-lg border border-zinc-800">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="sticky top-0 border-b border-zinc-800 bg-zinc-950/95 text-zinc-500">
                  <tr>
                    <th className="px-2 py-1.5 font-medium">date</th>
                    <th className="px-2 py-1.5 font-medium">close</th>
                    <th className="px-2 py-1.5 font-medium">volume</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-zinc-300">
                  {ohlcvGunluk.slice(-7).map((r) => (
                    <tr key={r.date} className="border-b border-zinc-800/60">
                      <td className="px-2 py-1.5">{r.date}</td>
                      <td className="px-2 py-1.5">${fmt(r.close, 2)}</td>
                      <td className="px-2 py-1.5 text-zinc-500">
                        {fmtVol(r.volume)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3 className="mt-6 text-xs font-medium uppercase text-zinc-500">
              Teknik indikatörler (hesaplanan)
            </h3>
            <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
              {(
                [
                  ["ma_7", teknikEn.ma_7, "$", 2],
                  ["ma_30", teknikEn.ma_30, "$", 2],
                  ["rsi", teknikEn.rsi, "", 2],
                  ["macd", teknikEn.macd, "", 4],
                  ["bollinger_upper", teknikEn.bollinger_upper, "$", 2],
                  ["bollinger_lower", teknikEn.bollinger_lower, "$", 2],
                  ["volatility", teknikEn.volatility, "%", 2],
                ] as const
              ).map(([key, val, suf, dig]) => (
                <div
                  key={key}
                  className="flex justify-between gap-3 rounded border border-zinc-800/80 bg-zinc-950/30 px-3 py-2"
                >
                  <dt className="font-mono text-xs text-cyan-600/90">{key}</dt>
                  <dd className="font-mono text-zinc-200">
                    {val === null || Number.isNaN(val)
                      ? "—"
                      : suf === "$"
                        ? `$${fmt(val, dig)}`
                        : suf === "%"
                          ? `${fmt(val, dig)}%`
                          : fmt(val, dig)}
                  </dd>
                </div>
              ))}
            </dl>

            <h3 className="mt-6 text-xs font-medium uppercase text-zinc-500">
              Dış faktörler
            </h3>
            <dl className="mt-2 space-y-2 text-sm">
              <div className="flex flex-wrap justify-between gap-2 border-b border-zinc-800/60 py-2">
                <dt className="font-mono text-xs text-violet-300/90">
                  btc_dominance
                </dt>
                <dd className="font-mono text-zinc-200">
                  {disFaktorler.btc_dominance === null
                    ? "—"
                    : `${fmt(disFaktorler.btc_dominance, 2)}%`}
                </dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2 border-b border-zinc-800/60 py-2">
                <dt className="font-mono text-xs text-violet-300/90">
                  fear_greed_index
                </dt>
                <dd className="font-mono text-zinc-200">
                  {disFaktorler.fear_greed_index === null
                    ? "—"
                    : `${disFaktorler.fear_greed_index}${
                        disFaktorler.fear_greed_label
                          ? ` (${disFaktorler.fear_greed_label})`
                          : ""
                      }`}
                </dd>
              </div>
              <div className="rounded border border-zinc-800/60 bg-zinc-950/30 px-3 py-2">
                <dt className="font-mono text-xs text-violet-300/90">
                  google_trends
                </dt>
                <dd className="mt-1 text-xs leading-relaxed text-zinc-400">
                  score:{" "}
                  {disFaktorler.google_trends.score === null
                    ? "null"
                    : disFaktorler.google_trends.score}{" "}
                  — {disFaktorler.google_trends.not_tr}
                </dd>
              </div>
              <div className="rounded border border-zinc-800/60 bg-zinc-950/30 px-3 py-2">
                <dt className="font-mono text-xs text-violet-300/90">
                  twitter_sentiment
                </dt>
                <dd className="mt-1 text-xs leading-relaxed text-zinc-400">
                  score:{" "}
                  {disFaktorler.twitter_sentiment.score === null
                    ? "null"
                    : disFaktorler.twitter_sentiment.score}{" "}
                  — {disFaktorler.twitter_sentiment.not_tr}
                </dd>
              </div>
            </dl>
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
                    <dt className="text-zinc-500">SMA 7 / SMA 30</dt>
                    <dd className="font-mono text-white">
                      {fmt(analysis.ma7)} / {fmt(analysis.ma30)}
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

            <div className="rounded-xl border border-emerald-900/35 bg-emerald-950/20 p-6">
              <h2 className="text-sm font-medium text-emerald-200/95">
                Grafik yapısı (mum verisi)
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-zinc-500">
                {analysis.grafikYapisi.veriAciklama} Pivot yarım genişlik:{" "}
                {analysis.grafikYapisi.pivotYarimGenislik} mum (her iki
                yanda). Bu, grafikte gördüğünüz çubuklarla aynı OHLC sayılarıdır;
                ekran görüntüsü okunmaz.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    analysis.grafikYapisi.yonelim === "yukselis"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : analysis.grafikYapisi.yonelim === "dusus"
                        ? "bg-red-500/20 text-red-300"
                        : "bg-zinc-700 text-zinc-300"
                  }`}
                >
                  {analysis.grafikYapisi.yonelim === "yukselis"
                    ? "Yapı: yükseliş baskısı"
                    : analysis.grafikYapisi.yonelim === "dusus"
                      ? "Yapı: düşüş baskısı"
                      : "Yapı: yatay / belirsiz"}
                </span>
              </div>
              <p className="mt-3 text-sm text-zinc-300">
                {analysis.grafikYapisi.yonelimAciklama}
              </p>
              <p className="mt-3 text-sm text-zinc-400">
                {analysis.grafikYapisi.sonMumOzeti}
              </p>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/40 p-3">
                  <dt className="text-xs text-zinc-500">20 günlük kanal</dt>
                  <dd className="mt-1 font-mono text-zinc-200">
                    ${fmt(analysis.grafikYapisi.kanal20GunAlt, 2)} – $
                    {fmt(analysis.grafikYapisi.kanal20GunUst, 2)}
                  </dd>
                  <dd className="mt-2 text-xs text-zinc-500">
                    Kapanış band içinde ~%
                    {fmt(analysis.grafikYapisi.kanalIciKonumYuzde, 0)} (0=alt,
                    100=üst)
                  </dd>
                </div>
                <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/40 p-3">
                  <dt className="text-xs text-zinc-500">Özet</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-zinc-300">
                    {analysis.grafikYapisi.ozetCumle}
                  </dd>
                </div>
              </dl>
              <div className="mt-6 grid gap-6 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-medium uppercase text-zinc-500">
                    Swing destek adayları (altında)
                  </h3>
                  <ul className="mt-2 space-y-2 font-mono text-sm text-cyan-200/90">
                    {analysis.grafikYapisi.destekler.length === 0 ? (
                      <li className="text-zinc-500">—</li>
                    ) : (
                      analysis.grafikYapisi.destekler.map((s, i) => (
                        <li key={`d-${i}`}>
                          ${fmt(s.usd, 2)}{" "}
                          <span className="text-zinc-500">
                            (~%{fmt(s.sonKapanisaGoreYuzde, 2)} aşağı)
                          </span>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-medium uppercase text-zinc-500">
                    Swing direnç adayları (üstünde)
                  </h3>
                  <ul className="mt-2 space-y-2 font-mono text-sm text-amber-200/90">
                    {analysis.grafikYapisi.direncler.length === 0 ? (
                      <li className="text-zinc-500">—</li>
                    ) : (
                      analysis.grafikYapisi.direncler.map((s, i) => (
                        <li key={`r-${i}`}>
                          ${fmt(s.usd, 2)}{" "}
                          <span className="text-zinc-500">
                            (~%{fmt(s.sonKapanisaGoreYuzde, 2)} yukarı)
                          </span>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-sky-900/40 bg-sky-950/20 p-6">
              <h2 className="text-sm font-medium text-sky-200/95">
                Zamana göre senaryolar (bootstrap)
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-zinc-500">
                {analysis.zamanSenaryosuNotu}
              </p>
              {analysis.zamanSenaryolari.length === 0 ? (
                <p className="mt-4 text-sm text-zinc-500">
                  Bu pencere için senaryo üretilemedi (çok az mum).
                </p>
              ) : (
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[320px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-zinc-800 text-xs uppercase text-zinc-500">
                        <th className="py-2 pr-3 font-medium">Ufuk</th>
                        <th className="py-2 pr-3 font-medium">Medyan</th>
                        <th className="py-2 pr-3 font-medium">Kapanışa %</th>
                        <th className="py-2 font-medium">%10 – %90 bant</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono text-zinc-200">
                      {analysis.zamanSenaryolari.map((z) => (
                        <tr
                          key={z.gun}
                          className="border-b border-zinc-800/70 last:border-0"
                        >
                          <td className="py-3 pr-3 text-zinc-400">
                            {z.gun === 365
                              ? "~1 yıl"
                              : z.gun === 90
                                ? "~3 ay"
                                : z.gun === 30
                                  ? "~1 ay"
                                  : `${z.gun} gün`}
                          </td>
                          <td className="py-3 pr-3">
                            ${fmt(z.medyanUsd, 2)}
                          </td>
                          <td className="py-3 pr-3">
                            {fmtPct(z.medyanKapanisaGoreYuzde)}
                          </td>
                          <td className="py-3 text-xs sm:text-sm">
                            ${fmt(z.alt10Usd, 2)} – ${fmt(z.ust90Usd, 2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-amber-900/40 bg-amber-950/25 p-6">
              <h2 className="text-sm font-medium text-amber-200/95">
                Log-regresyon izdüşümü
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-amber-100/70">
                Son {analysis.regresyonKullanilanGun} günlük kapanışa log
                doğrusal uyum; çizgi ileri uzatılarak USD ve son kapanışa göre %
                üretilir. Aşağıdaki ortalamalar aynı mum serisindeki günlük
                kapanış getirilerinden hesaplanır. Bootstrap’ten farklıdır;
                piyasa doğrusal değildir.
              </p>
              <dl className="mt-4 grid gap-3 rounded-lg border border-amber-900/30 bg-black/20 p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-amber-200/60">
                    Ortalama günlük yükseliş (yukarı günler)
                  </dt>
                  <dd className="mt-1 font-mono text-amber-50">
                    {analysis.yillikGunlukGetiriOzeti.ortalamaYukselisGunYuzde !=
                    null
                      ? `${fmt(analysis.yillikGunlukGetiriOzeti.ortalamaYukselisGunYuzde, 3)}%`
                      : "—"}{" "}
                    <span className="text-xs text-amber-200/50">
                      (
                      {
                        analysis.yillikGunlukGetiriOzeti.pozitifGunSayisi
                      }{" "}
                      gün)
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-amber-200/60">
                    Ortalama günlük düşüş (aşağı günler)
                  </dt>
                  <dd className="mt-1 font-mono text-amber-50">
                    {analysis.yillikGunlukGetiriOzeti.ortalamaDususGunYuzde !=
                    null
                      ? `${fmt(analysis.yillikGunlukGetiriOzeti.ortalamaDususGunYuzde, 3)}%`
                      : "—"}{" "}
                    <span className="text-xs text-amber-200/50">
                      (
                      {
                        analysis.yillikGunlukGetiriOzeti.negatifGunSayisi
                      }{" "}
                      gün)
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-amber-200/60">
                    Ortalama mutlak günlük hareket
                  </dt>
                  <dd className="mt-1 font-mono text-amber-50">
                    {analysis.yillikGunlukGetiriOzeti
                      .ortalamaMutlakGunlukHareketYuzde != null
                      ? `${fmt(analysis.yillikGunlukGetiriOzeti.ortalamaMutlakGunlukHareketYuzde, 3)}%`
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-amber-200/60">Veri</dt>
                  <dd className="mt-1 text-xs text-amber-200/70">
                    {analysis.yillikGunlukGetiriOzeti.kullanilanMum} mum,{" "}
                    {analysis.yillikGunlukGetiriOzeti.gunlukGetiriSayisi}{" "}
                    günlük getiri; düz gün{" "}
                    {analysis.yillikGunlukGetiriOzeti.duzGunSayisi}.
                  </dd>
                </div>
              </dl>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[280px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-amber-900/40 text-xs uppercase text-amber-200/60">
                      <th className="py-2 pr-4 font-medium">Ufuk</th>
                      <th className="py-2 pr-4 font-medium">İzdüşüm USD</th>
                      <th className="py-2 font-medium">Son kapanışa %</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono text-amber-50/95">
                    <tr className="border-b border-amber-900/25">
                      <td className="py-3 pr-4 text-amber-200/80">7 gün</td>
                      <td className="py-3 pr-4">
                        {analysis.regresyonHedef7Gun
                          ? `$${fmt(analysis.regresyonHedef7Gun.usd, 2)}`
                          : "—"}
                      </td>
                      <td className="py-3">
                        {fmtPct(analysis.regresyonHedef7Gun?.yuzde ?? null)}
                      </td>
                    </tr>
                    <tr className="border-b border-amber-900/25">
                      <td className="py-3 pr-4 text-amber-200/80">30 gün</td>
                      <td className="py-3 pr-4">
                        {analysis.regresyonHedef30Gun
                          ? `$${fmt(analysis.regresyonHedef30Gun.usd, 2)}`
                          : "—"}
                      </td>
                      <td className="py-3">
                        {fmtPct(analysis.regresyonHedef30Gun?.yuzde ?? null)}
                      </td>
                    </tr>
                    <tr className="border-b border-amber-900/25">
                      <td className="py-3 pr-4 text-amber-200/80">90 gün</td>
                      <td className="py-3 pr-4">
                        {analysis.regresyonHedef90Gun
                          ? `$${fmt(analysis.regresyonHedef90Gun.usd, 2)}`
                          : "—"}
                      </td>
                      <td className="py-3">
                        {fmtPct(analysis.regresyonHedef90Gun?.yuzde ?? null)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-amber-200/80">~365 gün</td>
                      <td className="py-3 pr-4">
                        {analysis.regresyonHedef365Gun
                          ? `$${fmt(analysis.regresyonHedef365Gun.usd, 2)}`
                          : "—"}
                      </td>
                      <td className="py-3">
                        {fmtPct(analysis.regresyonHedef365Gun?.yuzde ?? null)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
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
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
            <h2 className="text-lg font-medium text-white">Haberler</h2>
            <div className="mt-6 grid gap-6 lg:grid-cols-3">
              {opinionRss.length > 0 && (
                <div className="flex min-h-0 flex-col">
                  <h3 className="shrink-0 text-xs font-medium uppercase tracking-wide text-zinc-500">
                    Medya (RSS)
                  </h3>
                  <ul className="mt-3 max-h-80 space-y-2.5 overflow-y-auto text-sm">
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
                        <span className="block text-xs text-zinc-600">
                          {r.feedLabel}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {newsCoin.length > 0 && (
                <div className="flex min-h-0 flex-col">
                  <h3 className="shrink-0 text-xs font-medium uppercase tracking-wide text-zinc-500">
                    {coinLabel} etiketi
                  </h3>
                  <ul className="mt-3 max-h-80 space-y-2.5 overflow-y-auto text-sm">
                    {newsCoin.map((n, i) => (
                      <li key={`c-${n.url}-${i}`}>
                        <a
                          href={n.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-cyan-400 hover:underline"
                        >
                          {n.title}
                        </a>
                        <span className="block text-xs text-zinc-600">
                          {n.source}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {newsGlobal.length > 0 && (
                <div className="flex min-h-0 flex-col">
                  <h3 className="shrink-0 text-xs font-medium uppercase tracking-wide text-zinc-500">
                    Piyasa geneli
                  </h3>
                  <ul className="mt-3 max-h-80 space-y-2.5 overflow-y-auto text-sm">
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
                        <span className="block text-xs text-zinc-600">
                          {n.source}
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
              Ücretsiz:{" "}
              <code className="rounded bg-zinc-800 px-1 text-xs text-zinc-300">
                GEMINI_API_KEY
              </code>{" "}
              (
              <a
                href="https://aistudio.google.com/apikey"
                className="text-cyan-400 underline-offset-2 hover:underline"
                target="_blank"
                rel="noopener noreferrer"
                title="Google AI Studio"
              >
                AI Studio
              </a>
              ). Canlı sitede (Vercel) aynı anahtarı ortam değişkeni olarak
              ekleyin. Yerelde{" "}
              <code className="rounded bg-zinc-800 px-1 text-xs text-zinc-300">
                web/.env.local
              </code>
              . İsteğe bağlı Claude:{" "}
              <code className="rounded bg-zinc-800 px-1 text-xs text-zinc-300">
                ANTHROPIC_API_KEY
              </code>{" "}
              (ikisi tanımlıysa önce Claude).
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
              <p className="mt-3 whitespace-pre-wrap text-sm text-red-400/95">
                {aiError}
              </p>
            )}
            {aiBrief && (
              <div className="mt-6 whitespace-pre-wrap rounded-lg border border-zinc-800 bg-zinc-950/80 p-4 text-sm leading-relaxed text-zinc-200">
                {aiBrief}
              </div>
            )}
          </section>
        )}
          </>
        )}
      </main>

      <footer className="mt-auto border-t border-zinc-800 px-4 py-8 sm:px-8">
        <p className="mx-auto max-w-2xl text-center text-xs leading-relaxed text-zinc-500">
          <strong className="font-medium text-zinc-400">{SITE_NAME}</strong>{" "}
          — veriler CoinGecko, CryptoCompare, RSS ve diğer açık kaynaklardır;
          gecikme veya kesinti olabilir. Yayınlamak serbest; sorumluluk
          kullanıcıdadır. Yatırım tavsiyesi değildir.
        </p>
        <p className="mx-auto mt-3 max-w-xl text-center text-[11px] text-zinc-600">
          Kendi alanında paylaşım için: Vercel / Netlify vb. deploy et ve ortam
          değişkeninde{" "}
          <code className="rounded bg-zinc-800 px-1 text-zinc-400">
            NEXT_PUBLIC_SITE_URL=https://senin-domain.com
          </code>{" "}
          ayarla; böylece WhatsApp / iMessage önizlemesi doğru çalışır.
        </p>
      </footer>
    </div>
  );
}
