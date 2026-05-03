"use client";

import type { CoinGeckoCandle } from "@/lib/ohlc";
import {
  CandlestickSeries,
  ColorType,
  createChart,
  type CandlestickData,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from "lightweight-charts";
import { useEffect, useRef } from "react";

type Props = {
  ohlc: CoinGeckoCandle[];
  className?: string;
};

function toCandles(rows: CoinGeckoCandle[]): CandlestickData<Time>[] {
  return rows.map(([ms, open, high, low, close]) => ({
    time: Math.floor(ms / 1000) as Time,
    open,
    high,
    low,
    close,
  }));
}

export function CandleChart({ ohlc, className }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick", Time> | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: "#09090b" },
        textColor: "#a1a1aa",
      },
      grid: {
        vertLines: { color: "#27272a" },
        horzLines: { color: "#27272a" },
      },
      rightPriceScale: { borderColor: "#3f3f46" },
      timeScale: { borderColor: "#3f3f46" },
      width: el.clientWidth,
      height: 400,
    });
    chartRef.current = chart;

    const series = chart.addSeries(CandlestickSeries, {
      upColor: "#22c55e",
      downColor: "#ef4444",
      borderVisible: false,
      wickUpColor: "#22c55e",
      wickDownColor: "#ef4444",
    });
    seriesRef.current = series;

    const ro = new ResizeObserver(() => {
      if (containerRef.current) {
        chart.applyOptions({ width: containerRef.current.clientWidth });
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!seriesRef.current || ohlc.length === 0) return;
    seriesRef.current.setData(toCandles(ohlc));
    chartRef.current?.timeScale().fitContent();
  }, [ohlc]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ minHeight: 400 }}
    />
  );
}
