"use client"

import { useMemo, useRef, useCallback, useEffect, useState } from "react"
import { useSpreadStore } from "@/hooks/use-spread-store"
import { EXCHANGE_LABELS, STALE_THRESHOLD_MS, getSpreadColorClass } from "@/lib/constants"
import { cn } from "@/lib/utils"
import type { SpreadSnapshot, SortField, SortDirection, Exchange } from "@/lib/types"
import { getExchangeSymbolUrl } from "@/lib/exchange-urls"
import { ArrowUpDown, ArrowUp, ArrowDown, Clock, Copy, Check } from "lucide-react"
import { SpreadIndexChart } from "./spread-index-chart"

function formatPrice(price: number): string {
  if (price >= 1000) return price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  if (price >= 1) return price.toFixed(4)
  if (price >= 0.001) return price.toFixed(6)
  return price.toFixed(8)
}

function formatAge(timestamp: number): string {
  const age = Date.now() - timestamp
  if (age < 1000) return "<1s"
  if (age < 60000) return `${Math.floor(age / 1000)}s`
  if (age < 3600000) return `${Math.floor(age / 60000)}m`
  return `${Math.floor(age / 3600000)}h`
}

function getBaseTicker(symbol: string): string {
  return symbol.replace(/\/(USDT|USD|BUSD|USDC)$/i, "")
}

const TV_EXCHANGE_CODES: Record<Exchange, string> = {
  MEXC: "MEXC",
  Bybit: "BYBIT",
  Bitget: "BITGET",
  GateIO: "GATE",
}

function buildTradingViewSpread(symbol: string, exchangeA: Exchange, exchangeB: Exchange): string | null {
  const base = getBaseTicker(symbol)
  if (!base) return null
  const codeA = TV_EXCHANGE_CODES[exchangeA]
  const codeB = TV_EXCHANGE_CODES[exchangeB]
  if (!codeA || !codeB) return null
  // Формат вида: GATE:ESPUSDT.P/MEXC:ESPUSDT.P
  return `${codeA}:${base}USDT.P/${codeB}:${base}USDT.P`
}

function SymbolCell({ symbol, tvSymbol }: { symbol: string; tvSymbol?: string | null }) {
  const [copiedBase, setCopiedBase] = useState(false)
  const [copiedTv, setCopiedTv] = useState(false)
  const ticker = getBaseTicker(symbol)

  const handleCopyBase = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      navigator.clipboard.writeText(ticker).then(() => {
        setCopiedBase(true)
        setTimeout(() => setCopiedBase(false), 1200)
      })
    },
    [ticker]
  )

  const handleCopyTv = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      if (!tvSymbol) return
      navigator.clipboard.writeText(tvSymbol).then(() => {
        setCopiedTv(true)
        setTimeout(() => setCopiedTv(false), 1200)
      })
    },
    [tvSymbol]
  )

  return (
    <span className="group/sym inline-flex items-center gap-1.5">
      <span className="font-medium text-scanner-text-primary">{ticker}</span>
      {/* Копировать только тикер (ESP) */}
      <button
        type="button"
        onClick={handleCopyBase}
        className="opacity-0 group-hover/sym:opacity-100 transition-opacity p-0.5 rounded hover:bg-scanner-surface-hover"
        aria-label={`Скопировать тикер ${ticker}`}
        title={`Скопировать тикер ${ticker}`}
      >
        {copiedBase ? (
          <Check className="h-3 w-3 text-emerald-400" />
        ) : (
          <Copy className="h-3 w-3 text-scanner-text-muted" />
        )}
      </button>
      {/* Копировать строку для TradingView */}
      {tvSymbol && (
        <button
          type="button"
          onClick={handleCopyTv}
          className="opacity-0 group-hover/sym:opacity-100 transition-opacity p-0.5 rounded hover:bg-scanner-surface-hover"
          aria-label="Скопировать строку для TradingView"
          title={tvSymbol}
        >
          {copiedTv ? (
            <Check className="h-3 w-3 text-emerald-400" />
          ) : (
            <Copy className="h-3 w-3 text-scanner-text-muted" />
          )}
        </button>
      )}
    </span>
  )
}

interface ColumnDef {
  key: SortField
  label: string
  className: string
}

const COLUMNS: ColumnDef[] = [
  { key: "symbol", label: "Symbol", className: "text-left ml-[20px]" },
  { key: "priceA", label: "Exchange A / Price", className: "text-left" },
  { key: "priceB", label: "Exchange B / Price", className: "text-left" },
  { key: "spreadPct", label: "Spread %", className: "text-right" },
  { key: "timestamp", label: "Age", className: "text-right" },
]

function SortIcon({ field, currentSort }: { field: SortField; currentSort: { field: SortField; direction: SortDirection } }) {
  if (currentSort.field !== field) {
    return <ArrowUpDown className="h-3 w-3 opacity-30" />
  }
  return currentSort.direction === "asc" ? (
    <ArrowUp className="h-3 w-3 text-scanner-accent" />
  ) : (
    <ArrowDown className="h-3 w-3 text-scanner-accent" />
  )
}

export function SpreadTable() {
  const spreads = useSpreadStore((s) => s.spreads)
  const filters = useSpreadStore((s) => s.filters)
  const sort = useSpreadStore((s) => s.sort)
  const setSort = useSpreadStore((s) => s.setSort)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [flashIds, setFlashIds] = useState<Set<string>>(new Set())
  const prevSpreadsRef = useRef<Map<string, number>>(new Map())
  const [columnWidths, setColumnWidths] = useState<Record<SortField, number>>({
    symbol: 140,
    priceA: 210,
    priceB: 210,
    spreadPct: 120,
    timestamp: 90,
  })

  // Load saved column widths
  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const raw = window.localStorage.getItem("scanner-column-widths-v1")
      if (!raw) return
      const parsed = JSON.parse(raw) as Partial<Record<SortField, number>>
      setColumnWidths((prev) => ({ ...prev, ...parsed }))
    } catch {
      // ignore
    }
  }, [])

  // Detect changes for flash effect
  useEffect(() => {
    const newFlashIds = new Set<string>()
    for (const spread of spreads) {
      const prev = prevSpreadsRef.current.get(spread.id)
      if (prev !== undefined && Math.abs(prev - spread.spreadPct) > 0.01) {
        newFlashIds.add(spread.id)
      }
    }
    if (newFlashIds.size > 0) {
      setFlashIds(newFlashIds)
      const timer = setTimeout(() => setFlashIds(new Set()), 600)
      return () => clearTimeout(timer)
    }
    prevSpreadsRef.current = new Map(spreads.map((s) => [s.id, s.spreadPct]))
  }, [spreads])

  // Filter spreads
  const filteredSpreads = useMemo(() => {
    let result = spreads

    // Spread filters
    if (filters.minSpread > 0) {
      result = result.filter((s) => s.spreadPct >= filters.minSpread)
    }
    if (filters.maxSpread !== null) {
      result = result.filter((s) => s.spreadPct <= filters.maxSpread!)
    }

    // Exchange filter
    if (filters.exchanges.length > 0 && filters.exchanges.length < 4) {
      result = result.filter(
        (s) =>
          filters.exchanges.includes(s.exchangeA) &&
          filters.exchanges.includes(s.exchangeB)
      )
    }

    // Listing age filters (use earliest age across the two exchanges where available)
    if (filters.minListingAgeDays !== null || filters.maxListingAgeDays !== null) {
      result = result.filter((s) => {
        const ageA = useSpreadStore.getState().getTokenAgeDays(s.exchangeA, s.symbol)
        const ageB = useSpreadStore.getState().getTokenAgeDays(s.exchangeB, s.symbol)
        const ages = [ageA, ageB].filter((v): v is number => v !== null)
        if (ages.length === 0) {
          // If we know nothing about listing age, treat as very new so it can be excluded by min filters
          return filters.minListingAgeDays === null
        }
        const earliest = Math.min(...ages)
        if (filters.minListingAgeDays !== null && earliest < filters.minListingAgeDays) {
          return false
        }
        if (filters.maxListingAgeDays !== null && earliest > filters.maxListingAgeDays) {
          return false
        }
        return true
      })
    }

    // Symbol search
    if (filters.symbolSearch.trim()) {
      const search = filters.symbolSearch.toUpperCase().trim()
      result = result.filter((s) => s.symbol.includes(search))
    }

    // Require all exchanges filter
    if (filters.requireAllExchanges && filters.exchanges.length > 1) {
      const symbolExchanges = new Map<string, Set<Exchange>>()
      for (const s of spreads) {
        if (!symbolExchanges.has(s.symbol)) {
          symbolExchanges.set(s.symbol, new Set())
        }
        symbolExchanges.get(s.symbol)!.add(s.exchangeA)
        symbolExchanges.get(s.symbol)!.add(s.exchangeB)
      }
      result = result.filter((s) => {
        const exchanges = symbolExchanges.get(s.symbol)
        return exchanges && filters.exchanges.every((e) => exchanges.has(e))
      })
    }

    return result
  }, [spreads, filters])

  // Sort spreads
  const sortedSpreads = useMemo(() => {
    const sorted = [...filteredSpreads]
    const { field, direction } = sort
    const multiplier = direction === "asc" ? 1 : -1

    sorted.sort((a, b) => {
      switch (field) {
        case "symbol":
          return multiplier * a.symbol.localeCompare(b.symbol)
        case "spreadPct":
          return multiplier * (a.spreadPct - b.spreadPct)
        case "priceA":
          return multiplier * (a.priceA - b.priceA)
        case "priceB":
          return multiplier * (a.priceB - b.priceB)
        case "timestamp":
          return multiplier * (a.timestamp - b.timestamp)
        default:
          return 0
      }
    })

    return sorted
  }, [filteredSpreads, sort])

  const handleSort = useCallback(
    (field: SortField) => {
      if (sort.field === field) {
        setSort({ field, direction: sort.direction === "asc" ? "desc" : "asc" })
      } else {
        setSort({ field, direction: field === "spreadPct" ? "desc" : "asc" })
      }
    },
    [sort, setSort]
  )

  const handleResizeStart = useCallback(
    (e: React.MouseEvent<HTMLDivElement>, key: SortField) => {
      e.stopPropagation()
      const startX = e.clientX
      const startWidth = columnWidths[key]

      const onMouseMove = (moveEvent: MouseEvent) => {
        const delta = moveEvent.clientX - startX
        const next = Math.max(80, startWidth + delta)
        setColumnWidths((prev) => {
          const updated = { ...prev, [key]: next }
          try {
            if (typeof window !== "undefined") {
              window.localStorage.setItem("scanner-column-widths-v1", JSON.stringify(updated))
            }
          } catch {
            // ignore
          }
          return updated
        })
      }

      const onMouseUp = () => {
        window.removeEventListener("mousemove", onMouseMove)
        window.removeEventListener("mouseup", onMouseUp)
      }

      window.addEventListener("mousemove", onMouseMove)
      window.addEventListener("mouseup", onMouseUp)
    },
    [columnWidths]
  )

  const handleRowClick = useCallback(
    (spread: SpreadSnapshot) => {
      setExpandedId((prev) => (prev === spread.id ? null : spread.id))
    },
    []
  )

  const now = Date.now()

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Table header */}
      <div className="flex items-center border-b border-scanner-border bg-scanner-surface px-4 py-2">
        {COLUMNS.map((col) => (
          <div
            key={col.key}
            className={cn(
              "flex items-center shrink-0 scanner-col-resize",
              col.className
            )}
            style={{ width: columnWidths[col.key] }}
          >
            <button
              onClick={() => handleSort(col.key)}
              className="flex-1 flex items-center justify-center gap-1 text-xs font-medium text-scanner-text-muted hover:text-scanner-text-primary transition-colors text-center"
            >
              {col.label}
              <SortIcon field={col.key} currentSort={sort} />
            </button>
            <div
              onMouseDown={(e) => handleResizeStart(e, col.key)}
              className="ml-1 h-5 w-[3px] cursor-col-resize bg-transparent hover:bg-scanner-border"
            />
          </div>
        ))}
      </div>

      {/* Table body - scrollable */}
      <div className="flex-1 overflow-y-auto">
        {sortedSpreads.length === 0 ? (
          <div className="flex items-center justify-center py-20 text-sm text-scanner-text-muted">
            {spreads.length === 0
              ? "Waiting for exchange data..."
              : "No spreads match your filters"}
          </div>
        ) : (
          sortedSpreads.map((spread) => {
            const isStale = now - spread.timestamp > STALE_THRESHOLD_MS
            const isCritical = spread.spreadPct >= 3
            const isFlashing = flashIds.has(spread.id)
            const isExpanded = expandedId === spread.id

            const tvSymbol = buildTradingViewSpread(spread.symbol, spread.exchangeA, spread.exchangeB)

            return (
              <div key={spread.id}>
                <button
                  onClick={() => handleRowClick(spread)}
                  className={cn(
                    "scanner-row flex w-full items-center px-4 py-2 text-left text-xs transition-colors border-b border-scanner-border/30 cursor-pointer",
                    isFlashing && "row-flash",
                    isExpanded && "!bg-[#0B1120] border-b-0"
                  )}
                >
                  {/* Expand indicator */}
                  <div className="w-[20px] shrink-0">
                    <svg
                      width="10"
                      height="10"
                      viewBox="0 0 10 10"
                      className={cn(
                        "text-scanner-text-muted transition-transform duration-200",
                        isExpanded && "rotate-90"
                      )}
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path d="M3 1.5L7 5L3 8.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>

                  {/* Symbol */}
                  <div className="shrink-0 flex justify-center" style={{ width: columnWidths.symbol }}>
                    <SymbolCell symbol={spread.symbol} tvSymbol={tvSymbol} />
                  </div>

                  {/* Exchange A / Price A */}
                  <div className="shrink-0 flex justify-center" style={{ width: columnWidths.priceA }}>
                    <div className="flex items-center gap-2">
                      <a
                        href={getExchangeSymbolUrl(spread.exchangeA, spread.symbol)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-scanner-accent font-medium w-16 underline-offset-2 hover:underline"
                      >
                        {EXCHANGE_LABELS[spread.exchangeA]}
                      </a>
                      <span className="font-mono text-scanner-text-primary">
                        ${formatPrice(spread.priceA)}
                      </span>
                    </div>
                  </div>

                  {/* Exchange B / Price B */}
                  <div className="shrink-0 flex justify-center" style={{ width: columnWidths.priceB }}>
                    <div className="flex items-center gap-2">
                      <a
                        href={getExchangeSymbolUrl(spread.exchangeB, spread.symbol)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-scanner-text-muted font-medium w-16 underline-offset-2 hover:underline"
                      >
                        {EXCHANGE_LABELS[spread.exchangeB]}
                      </a>
                      <span className="font-mono text-scanner-text-primary">
                        ${formatPrice(spread.priceB)}
                      </span>
                    </div>
                  </div>

                  {/* Spread % */}
                  <div className="shrink-0 flex justify-center" style={{ width: columnWidths.spreadPct }}>
                    <span
                      className={cn(
                        "font-mono font-bold",
                        getSpreadColorClass(spread.spreadPct),
                        isCritical && "spread-glow"
                      )}
                    >
                      {spread.spreadPct.toFixed(2)}%
                    </span>
                  </div>

                  {/* Age */}
                  <div className="shrink-0 flex justify-center" style={{ width: columnWidths.timestamp }}>
                    <span
                      className={cn(
                        "font-mono flex items-center justify-center gap-1",
                        isStale ? "text-scanner-text-muted" : "text-scanner-text-muted"
                      )}
                    >
                      {isStale && <Clock className="h-3 w-3 text-scanner-text-muted opacity-50" />}
                      {formatAge(spread.timestamp)}
                    </span>
                  </div>
                </button>

                {/* Inline spread index chart */}
                {isExpanded && (
                  <div className="spread-index-expand border-b border-scanner-border/30">
                    <SpreadIndexChart
                      pairId={spread.id}
                      symbol={spread.symbol}
                      exchangeA={spread.exchangeA}
                      exchangeB={spread.exchangeB}
                      onClose={() => setExpandedId(null)}
                    />
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
