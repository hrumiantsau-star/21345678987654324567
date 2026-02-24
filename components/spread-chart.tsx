"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { useSpreadStore } from "@/hooks/use-spread-store"
import { EXCHANGE_LABELS, SCANNER_THEME, getSpreadColor } from "@/lib/constants"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const TIME_RANGES = [
  { label: "1h", ms: 60 * 60 * 1000 },
  { label: "4h", ms: 4 * 60 * 60 * 1000 },
  { label: "24h", ms: 24 * 60 * 60 * 1000 },
] as const

export function SpreadChart() {
  const selectedPair = useSpreadStore((s) => s.selectedPair)
  const selectPair = useSpreadStore((s) => s.selectPair)
  const alertThreshold = useSpreadStore((s) => s.alertConfig.threshold)

  const chartContainerRef = useRef<HTMLDivElement>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chartRef = useRef<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const seriesRef = useRef<any>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const thresholdLineRef = useRef<any>(null)
  const [selectedRange, setSelectedRange] = useState(2) // default 24h
  const [isChartReady, setIsChartReady] = useState(false)

  const pairId = selectedPair
    ? `${selectedPair.symbol}-${selectedPair.exchangeA}-${selectedPair.exchangeB}`
    : null

  // Initialize chart
  useEffect(() => {
    if (!selectedPair || !chartContainerRef.current) return

    let mounted = true

    async function initChart() {
      const lc = await import("lightweight-charts")
      if (!mounted || !chartContainerRef.current) return

      // Clear previous chart
      if (chartRef.current) {
        chartRef.current.remove()
        chartRef.current = null
      }

      const chart = lc.createChart(chartContainerRef.current, {
        width: chartContainerRef.current.clientWidth,
        height: 350,
        layout: {
          background: { color: SCANNER_THEME.bg },
          textColor: SCANNER_THEME.textMuted,
          fontSize: 11,
        },
        grid: {
          vertLines: { color: SCANNER_THEME.border },
          horzLines: { color: SCANNER_THEME.border },
        },
        crosshair: {
          mode: lc.CrosshairMode.Normal,
          vertLine: { color: SCANNER_THEME.accent, width: 1, style: lc.LineStyle.Dashed },
          horzLine: { color: SCANNER_THEME.accent, width: 1, style: lc.LineStyle.Dashed },
        },
        timeScale: {
          borderColor: SCANNER_THEME.border,
          timeVisible: true,
          secondsVisible: false,
        },
        rightPriceScale: {
          borderColor: SCANNER_THEME.border,
        },
      })

      const spreadSeries = chart.addLineSeries({
        color: SCANNER_THEME.green,
        lineWidth: 2,
        priceFormat: { type: "custom", formatter: (price: number) => price.toFixed(2) + "%" },
      })

      // Threshold reference line series
      const thresholdSeries = chart.addLineSeries({
        color: SCANNER_THEME.red,
        lineWidth: 1,
        lineStyle: 2, // Dashed
        priceFormat: { type: "custom", formatter: (price: number) => price.toFixed(1) + "%" },
        crosshairMarkerVisible: false,
        lastValueVisible: true,
      })

      chartRef.current = chart
      seriesRef.current = spreadSeries
      thresholdLineRef.current = thresholdSeries
      setIsChartReady(true)

      // Handle resize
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
        thresholdLineRef.current = null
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
  }, [selectedPair])

  // Update chart data
  useEffect(() => {
    if (!isChartReady || !pairId || !seriesRef.current) return

    const updateChart = () => {
      const history = useSpreadStore.getState().getHistory(pairId)
      const rangeMs = TIME_RANGES[selectedRange].ms
      const cutoff = Date.now() - rangeMs
      const filtered = history.filter((p) => p.time > cutoff)

      if (filtered.length === 0 || !seriesRef.current) return

      const data = filtered.map((p) => ({
        time: Math.floor(p.time / 1000) as number,
        value: p.spreadPct,
      }))

      // Determine line color based on latest spread value
      const latestSpread = data[data.length - 1]?.value || 0
      seriesRef.current.applyOptions({ color: getSpreadColor(latestSpread) })
      seriesRef.current.setData(data)

      // Update threshold line
      if (thresholdLineRef.current && data.length >= 2) {
        thresholdLineRef.current.setData([
          { time: data[0].time, value: alertThreshold },
          { time: data[data.length - 1].time, value: alertThreshold },
        ])
      }

      chartRef.current?.timeScale().fitContent()
    }

    updateChart()
    const interval = setInterval(updateChart, 2000)
    return () => clearInterval(interval)
  }, [isChartReady, pairId, selectedRange, alertThreshold])

  const handleClose = useCallback(() => {
    selectPair(null)
  }, [selectPair])

  return (
    <Dialog open={!!selectedPair} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-3xl bg-scanner-bg border-scanner-border text-scanner-text-primary">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-scanner-text-primary">
            {selectedPair && (
              <>
                <span className="font-mono">{selectedPair.symbol}</span>
                <span className="text-sm text-scanner-text-muted font-normal">
                  {EXCHANGE_LABELS[selectedPair.exchangeA]} vs {EXCHANGE_LABELS[selectedPair.exchangeB]}
                </span>
              </>
            )}
          </DialogTitle>
        </DialogHeader>

        {/* Time range selector */}
        <div className="flex items-center gap-1">
          {TIME_RANGES.map((range, index) => (
            <Button
              key={range.label}
              variant="ghost"
              size="sm"
              onClick={() => setSelectedRange(index)}
              className={cn(
                "h-7 px-3 text-xs",
                selectedRange === index
                  ? "bg-scanner-accent text-scanner-text-primary hover:bg-scanner-accent/90"
                  : "text-scanner-text-muted hover:text-scanner-text-primary hover:bg-scanner-surface"
              )}
            >
              {range.label}
            </Button>
          ))}
          <span className="ml-2 text-xs text-scanner-text-muted">
            Alert threshold: {alertThreshold.toFixed(1)}%
          </span>
        </div>

        {/* Chart container */}
        <div ref={chartContainerRef} className="w-full rounded-md overflow-hidden" />

        {!isChartReady && selectedPair && (
          <div className="flex items-center justify-center h-[350px] text-scanner-text-muted text-sm">
            Loading chart...
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
