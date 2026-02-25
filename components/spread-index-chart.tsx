"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { useSpreadStore } from "@/hooks/use-spread-store"
import { EXCHANGE_LABELS, SCANNER_THEME } from "@/lib/constants"
import { cn } from "@/lib/utils"
import type { Exchange } from "@/lib/types"

// Candle timeframes (bucket size for OHLC)
const TIMEFRAMES = [
  { label: "1m", ms: 1 * 60 * 1000 },
  { label: "3m", ms: 3 * 60 * 1000 },
  { label: "5m", ms: 5 * 60 * 1000 },
  { label: "15m", ms: 15 * 60 * 1000 },
  { label: "30m", ms: 30 * 60 * 1000 },
  { label: "1h", ms: 60 * 60 * 1000 },
  { label: "1d", ms: 24 * 60 * 60 * 1000 },
] as const

interface SpreadIndexChartProps {
  pairId: string
  symbol: string
  exchangeA: Exchange
  exchangeB: Exchange
  onClose: () => void
}

export function SpreadIndexChart({ pairId, symbol, exchangeA, exchangeB, onClose }: SpreadIndexChartProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chartRef = useRef<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const seriesRef = useRef<any>(null)
  const [selectedTimeframe, setSelectedTimeframe] = useState(0) // index in TIMEFRAMES
  const [isChartReady, setIsChartReady] = useState(false)
  const [latestValue, setLatestValue] = useState<number | null>(null)
  const tokenAgeA = useSpreadStore((s) => s.getTokenAgeDays(exchangeA, symbol))
  const tokenAgeB = useSpreadStore((s) => s.getTokenAgeDays(exchangeB, symbol))

  useEffect(() => {
    if (!chartContainerRef.current) return

    let mounted = true

    async function initChart() {
      const lc = await import("lightweight-charts")
      if (!mounted || !chartContainerRef.current) return

      if (chartRef.current) {
        chartRef.current.remove()
        chartRef.current = null
      }

      const chart = lc.createChart(chartContainerRef.current, {
        width: chartContainerRef.current.clientWidth,
        height: 280,
        layout: {
          background: { color: "#0B1120" },
          textColor: SCANNER_THEME.textMuted,
          fontSize: 11,
        },
        grid: {
          vertLines: { color: "rgba(51, 65, 85, 0.4)" },
          horzLines: { color: "rgba(51, 65, 85, 0.4)" },
        },
        crosshair: {
          mode: lc.CrosshairMode.Normal,
          vertLine: { color: SCANNER_THEME.accent, width: 1, style: lc.LineStyle.Dashed },
          horzLine: { color: SCANNER_THEME.accent, width: 1, style: lc.LineStyle.Dashed },
        },
        timeScale: {
          borderColor: "rgba(51, 65, 85, 0.6)",
          timeVisible: true,
          secondsVisible: false,
        },
        rightPriceScale: {
          borderColor: "rgba(51, 65, 85, 0.6)",
        },
      })

      const candleSeries = chart.addCandlestickSeries({
        upColor: SCANNER_THEME.green,
        downColor: SCANNER_THEME.red,
        wickUpColor: SCANNER_THEME.green,
        wickDownColor: SCANNER_THEME.red,
        borderUpColor: SCANNER_THEME.green,
        borderDownColor: SCANNER_THEME.red,
        priceFormat: {
          type: "custom",
          formatter: (price: number) => (price >= 0 ? "+" : "") + price.toFixed(3) + "%",
        },
      })

      chartRef.current = chart
      seriesRef.current = candleSeries
      setIsChartReady(true)

      const handleResize = () => {
        if (chartContainerRef.current && chartRef.current) {
          chartRef.current.applyOptions({
            width: chartContainerRef.current.clientWidth,
          })
        }
      }

      const resizeObserver = new ResizeObserver(handleResize)
      resizeObserver.observe(chartContainerRef.current!)

      return () => {
        resizeObserver.disconnect()
        chart.remove()
        chartRef.current = null
        seriesRef.current = null
      }
    }

    initChart()

    return () => {
      mounted = false
      if (chartRef.current) {
        chartRef.current.remove()
        chartRef.current = null
      }
      setIsChartReady(false)
    }
  }, [])

  const updateChart = useCallback(() => {
    const history = useSpreadStore.getState().getHistory(pairId)
    if (!seriesRef.current || history.length === 0) return

    const timeframe = TIMEFRAMES[selectedTimeframe]
    const bucketMs = timeframe.ms

    // Show roughly the last 24 hours of data, bucketed into the selected timeframe
    const cutoff = Date.now() - 24 * 60 * 60 * 1000
    const filtered = history.filter((p) => p.time > cutoff)
    if (filtered.length === 0) return

    const buckets = new Map<number, number[]>()

    for (const p of filtered) {
      const midPrice = (p.priceA + p.priceB) / 2
      const signedSpread = midPrice > 0 ? ((p.priceA - p.priceB) / midPrice) * 100 : 0
      const bucketTime = Math.floor(p.time / bucketMs) * bucketMs
      const arr = buckets.get(bucketTime)
      if (arr) {
        arr.push(signedSpread)
      } else {
        buckets.set(bucketTime, [signedSpread])
      }
    }

    const sortedTimes = Array.from(buckets.keys()).sort((a, b) => a - b)
    if (sortedTimes.length === 0) return

    const data = sortedTimes.map((t) => {
      const values = buckets.get(t)!
      const open = values[0]
      const close = values[values.length - 1]
      let high = values[0]
      let low = values[0]
      for (const v of values) {
        if (v > high) high = v
        if (v < low) low = v
      }
      return {
        time: Math.floor(t / 1000) as number,
        open,
        high,
        low,
        close,
      }
    })

    seriesRef.current.setData(data)

    const lastCandle = data[data.length - 1]
    const latest = lastCandle ? lastCandle.close : null
    setLatestValue(latest)
  }, [pairId, selectedTimeframe])

  useEffect(() => {
    if (!isChartReady) return
    updateChart()
    const interval = setInterval(updateChart, 2000)
    return () => clearInterval(interval)
  }, [isChartReady, updateChart])

  const baseTicker = symbol.replace(/\/(USDT|USD|BUSD|USDC)$/i, "")

  return (
    <div className="spread-index-panel border-t border-scanner-border/50 bg-[#0B1120]">
      <div className="flex items-center justify-between px-4 py-2">
        {/* Title */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] uppercase tracking-wider text-scanner-text-muted font-medium">Index</span>
            <span className="font-mono text-sm text-scanner-text-primary font-semibold">{baseTicker}</span>
          </div>
          <span className="text-xs text-scanner-text-muted">
            {EXCHANGE_LABELS[exchangeA]}
            <span className="mx-1 text-scanner-text-muted/50">/</span>
            {EXCHANGE_LABELS[exchangeB]}
          </span>
          {latestValue !== null && (
            <span
              className={cn(
                "font-mono text-xs font-bold",
                latestValue >= 0 ? "text-scanner-green" : "text-scanner-red"
              )}
            >
              {latestValue >= 0 ? "+" : ""}
              {latestValue.toFixed(3)}%
            </span>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-md bg-scanner-surface/60 p-0.5">
            {TIMEFRAMES.map((range, index) => (
              <button
                key={range.label}
                onClick={(e) => {
                  e.stopPropagation()
                  setSelectedTimeframe(index)
                }}
                className={cn(
                  "px-2.5 py-1 text-[10px] font-medium rounded-sm transition-colors",
                  selectedTimeframe === index
                    ? "bg-scanner-accent text-white"
                    : "text-scanner-text-muted hover:text-scanner-text-primary"
                )}
              >
                {range.label}
              </button>
            ))}
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation()
              onClose()
            }}
            className="ml-1 p-1 rounded hover:bg-scanner-surface text-scanner-text-muted hover:text-scanner-text-primary transition-colors"
            aria-label="Close chart"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M3.5 3.5L10.5 10.5M10.5 3.5L3.5 10.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>

      {(tokenAgeA !== null || tokenAgeB !== null) && (
        <div className="px-4 pb-1 text-[10px] text-scanner-text-muted flex gap-4">
          {tokenAgeA !== null && (
            <span>
              {EXCHANGE_LABELS[exchangeA]} age:{" "}
              <span className="font-mono text-scanner-text-primary">
                {tokenAgeA.toFixed(1)} d
              </span>
            </span>
          )}
          {tokenAgeB !== null && (
            <span>
              {EXCHANGE_LABELS[exchangeB]} age:{" "}
              <span className="font-mono text-scanner-text-primary">
                {tokenAgeB.toFixed(1)} d
              </span>
            </span>
          )}
        </div>
      )}

      {/* Zero reference label */}
      <div className="relative">
        <div ref={chartContainerRef} className="w-full" />
        {!isChartReady && (
          <div className="flex items-center justify-center h-[280px] text-scanner-text-muted text-xs">
            Loading chart...
          </div>
        )}
      </div>
    </div>
  )
}
