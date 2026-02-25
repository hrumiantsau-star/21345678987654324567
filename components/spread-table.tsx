"use client"

import { useMemo, useRef, useCallback, useEffect, useState } from "react"
import { useSpreadStore } from "@/hooks/use-spread-store"
import { EXCHANGE_LABELS, STALE_THRESHOLD_MS, getSpreadColorClass } from "@/lib/constants"
import { cn } from "@/lib/utils"
import type { SpreadSnapshot, SortField, SortDirection, Exchange } from "@/lib/types"
import { ArrowUpDown, ArrowUp, ArrowDown, Clock, Copy, Check } from "lucide-react"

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

function SymbolCell({ symbol }: { symbol: string }) {
  const [copied, setCopied] = useState(false)
  const ticker = getBaseTicker(symbol)

  const handleCopy = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      navigator.clipboard.writeText(ticker).then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 1200)
      })
    },
    [ticker]
  )

  return (
    <span className="group/sym inline-flex items-center gap-1.5">
      <span className="font-medium text-scanner-text-primary">{ticker}</span>
      <button
        type="button"
        onClick={handleCopy}
        className="opacity-0 group-hover/sym:opacity-100 transition-opacity p-0.5 rounded hover:bg-scanner-surface-hover"
        aria-label={`Copy ${ticker}`}
      >
        {copied ? (
          <Check className="h-3 w-3 text-emerald-400" />
        ) : (
          <Copy className="h-3 w-3 text-scanner-text-muted" />
        )}
      </button>
    </span>
  )
}

interface ColumnDef {
  key: SortField
  label: string
  className: string
}

const COLUMNS: ColumnDef[] = [
  { key: "symbol", label: "Symbol", className: "w-[140px] text-left" },
  { key: "priceA", label: "Exchange A / Price", className: "w-[200px] text-left" },
  { key: "priceB", label: "Exchange B / Price", className: "w-[200px] text-left" },
  { key: "spreadPct", label: "Spread %", className: "w-[120px] text-right" },
  { key: "timestamp", label: "Age", className: "w-[80px] text-right" },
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
  const selectPair = useSpreadStore((s) => s.selectPair)
  const [flashIds, setFlashIds] = useState<Set<string>>(new Set())
  const prevSpreadsRef = useRef<Map<string, number>>(new Map())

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

    // Min spread filter
    if (filters.minSpread > 0) {
      result = result.filter((s) => s.spreadPct >= filters.minSpread)
    }

    // Exchange filter
    if (filters.exchanges.length > 0 && filters.exchanges.length < 4) {
      result = result.filter(
        (s) =>
          filters.exchanges.includes(s.exchangeA) &&
          filters.exchanges.includes(s.exchangeB)
      )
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

  const handleRowClick = useCallback(
    (spread: SpreadSnapshot) => {
      selectPair({
        symbol: spread.symbol,
        exchangeA: spread.exchangeA,
        exchangeB: spread.exchangeB,
      })
    },
    [selectPair]
  )

  const now = Date.now()

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Table header */}
      <div className="flex items-center border-b border-scanner-border bg-scanner-surface px-4 py-2">
        {COLUMNS.map((col) => (
          <button
            key={col.key}
            onClick={() => handleSort(col.key)}
            className={cn(
              "flex items-center gap-1 text-xs font-medium text-scanner-text-muted hover:text-scanner-text-primary transition-colors shrink-0",
              col.className
            )}
          >
            {col.label}
            <SortIcon field={col.key} currentSort={sort} />
          </button>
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

            return (
              <button
                key={spread.id}
                onClick={() => handleRowClick(spread)}
                className={cn(
                  "scanner-row flex w-full items-center px-4 py-2 text-left text-xs transition-colors border-b border-scanner-border/30 cursor-pointer",
                  isFlashing && "row-flash"
                )}
              >
                {/* Symbol */}
                <div className="w-[140px] shrink-0">
                  <SymbolCell symbol={spread.symbol} />
                </div>

                {/* Exchange A / Price A */}
                <div className="w-[200px] shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-scanner-accent font-medium w-16">
                      {EXCHANGE_LABELS[spread.exchangeA]}
                    </span>
                    <span className="font-mono text-scanner-text-primary">
                      ${formatPrice(spread.priceA)}
                    </span>
                  </div>
                </div>

                {/* Exchange B / Price B */}
                <div className="w-[200px] shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-scanner-text-muted font-medium w-16">
                      {EXCHANGE_LABELS[spread.exchangeB]}
                    </span>
                    <span className="font-mono text-scanner-text-primary">
                      ${formatPrice(spread.priceB)}
                    </span>
                  </div>
                </div>

                {/* Spread % */}
                <div className="w-[120px] shrink-0 text-right">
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
                <div className="w-[80px] shrink-0 text-right">
                  <span
                    className={cn(
                      "font-mono flex items-center justify-end gap-1",
                      isStale ? "text-scanner-text-muted" : "text-scanner-text-muted"
                    )}
                  >
                    {isStale && <Clock className="h-3 w-3 text-scanner-text-muted opacity-50" />}
                    {formatAge(spread.timestamp)}
                  </span>
                </div>
              </button>
            )
          })
        )}
      </div>
    </div>
  )
}
