"use client"

import { useSpreadStore } from "@/hooks/use-spread-store"
import { EXCHANGES, EXCHANGE_LABELS, REFRESH_INTERVAL_OPTIONS } from "@/lib/constants"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Search, RotateCcw, Timer } from "lucide-react"
import type { Exchange } from "@/lib/types"

export function FilterBar() {
  const filters = useSpreadStore((s) => s.filters)
  const setFilter = useSpreadStore((s) => s.setFilter)

  const handleExchangeToggle = (exchange: Exchange, checked: boolean) => {
    const current = filters.exchanges
    if (checked) {
      setFilter({ exchanges: [...current, exchange] })
    } else {
      const next = current.filter((e) => e !== exchange)
      // Prevent unchecking all
      if (next.length > 0) {
        setFilter({ exchanges: next })
      }
    }
  }

  const handleReset = () => {
    setFilter({
      minSpread: 0,
      maxSpread: null,
      minListingAgeDays: null,
      maxListingAgeDays: null,
      exchanges: [...EXCHANGES],
      symbolSearch: "",
      requireAllExchanges: false,
      refreshInterval: 10_000,
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-4 border-b border-scanner-border bg-scanner-surface px-4 py-2.5">
      {/* Symbol search */}
      <div className="relative w-48">
        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-scanner-text-muted" />
        <Input
          type="text"
          placeholder="Search symbol..."
          value={filters.symbolSearch}
          onChange={(e) => setFilter({ symbolSearch: e.target.value })}
          className="h-8 bg-scanner-bg border-scanner-border pl-8 text-xs text-scanner-text-primary placeholder:text-scanner-text-muted"
        />
      </div>

      {/* Spread % filters */}
      <div className="flex items-center gap-2">
        <Label className="text-xs text-scanner-text-muted whitespace-nowrap">
          Spread %
        </Label>
        <Input
          type="number"
          inputMode="decimal"
          step="0.1"
          placeholder="min"
          value={Number.isFinite(filters.minSpread) ? String(filters.minSpread) : ""}
          onChange={(e) => {
            const v = e.target.value
            setFilter({ minSpread: v === "" ? 0 : Number(v) || 0 })
          }}
          className="h-8 w-16 bg-scanner-bg border-scanner-border px-2 text-xs font-mono text-scanner-text-primary"
        />
        <span className="text-xs text-scanner-text-muted">to</span>
        <Input
          type="number"
          inputMode="decimal"
          step="0.1"
          placeholder="max"
          value={filters.maxSpread ?? ""}
          onChange={(e) => {
            const v = e.target.value
            setFilter({ maxSpread: v === "" ? null : Number(v) || 0 })
          }}
          className="h-8 w-16 bg-scanner-bg border-scanner-border px-2 text-xs font-mono text-scanner-text-primary"
        />
        <span className="text-xs text-scanner-text-muted">%</span>
      </div>

      {/* Listing age filters (days) */}
      <div className="flex items-center gap-2">
        <Label className="text-xs text-scanner-text-muted whitespace-nowrap">
          Age (days)
        </Label>
        <Input
          type="number"
          inputMode="decimal"
          step="1"
          placeholder="min"
          value={filters.minListingAgeDays ?? ""}
          onChange={(e) => {
            const v = e.target.value
            setFilter({ minListingAgeDays: v === "" ? null : Number(v) || 0 })
          }}
          className="h-8 w-16 bg-scanner-bg border-scanner-border px-2 text-xs font-mono text-scanner-text-primary"
        />
        <span className="text-xs text-scanner-text-muted">to</span>
        <Input
          type="number"
          inputMode="decimal"
          step="1"
          placeholder="max"
          value={filters.maxListingAgeDays ?? ""}
          onChange={(e) => {
            const v = e.target.value
            setFilter({ maxListingAgeDays: v === "" ? null : Number(v) || 0 })
          }}
          className="h-8 w-16 bg-scanner-bg border-scanner-border px-2 text-xs font-mono text-scanner-text-primary"
        />
        <span className="text-xs text-scanner-text-muted">d</span>
      </div>

      {/* Exchange checkboxes */}
      <div className="flex items-center gap-3">
        {EXCHANGES.map((exchange) => (
          <label
            key={exchange}
            className="flex items-center gap-1.5 cursor-pointer"
          >
            <Checkbox
              checked={filters.exchanges.includes(exchange)}
              onCheckedChange={(checked) =>
                handleExchangeToggle(exchange, checked === true)
              }
              className="h-3.5 w-3.5 border-scanner-border data-[state=checked]:bg-scanner-accent data-[state=checked]:border-scanner-accent"
            />
            <span className="text-xs text-scanner-text-muted">
              {EXCHANGE_LABELS[exchange]}
            </span>
          </label>
        ))}
      </div>

      {/* All exchanges toggle */}
      <div className="flex items-center gap-1.5">
        <Switch
          checked={filters.requireAllExchanges}
          onCheckedChange={(checked) =>
            setFilter({ requireAllExchanges: checked })
          }
          className="data-[state=checked]:bg-scanner-accent"
        />
        <Label className="text-xs text-scanner-text-muted cursor-pointer whitespace-nowrap">
          All Exchanges
        </Label>
      </div>

      {/* Refresh interval selector */}
      <div className="flex items-center gap-1.5">
        <Timer className="h-3.5 w-3.5 text-scanner-text-muted" />
        <Label className="text-xs text-scanner-text-muted whitespace-nowrap">
          Refresh
        </Label>
        <div className="flex items-center rounded-md border border-scanner-border overflow-hidden">
          {REFRESH_INTERVAL_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setFilter({ refreshInterval: opt.value })}
              className={`px-2.5 py-1 text-[11px] font-mono transition-colors ${
                filters.refreshInterval === opt.value
                  ? "bg-scanner-accent text-scanner-text-primary"
                  : "bg-scanner-bg text-scanner-text-muted hover:bg-scanner-surface-hover hover:text-scanner-text-primary"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Reset button */}
      <Button
        variant="ghost"
        size="sm"
        onClick={handleReset}
        className="h-7 px-2 text-xs text-scanner-text-muted hover:text-scanner-text-primary hover:bg-scanner-surface-hover"
      >
        <RotateCcw className="mr-1 h-3 w-3" />
        Reset
      </Button>
    </div>
  )
}
