"use client"

import { useSpreadStore } from "@/hooks/use-spread-store"
import { EXCHANGES, EXCHANGE_LABELS } from "@/lib/constants"
import type { ConnectionStatus } from "@/lib/types"
import { cn } from "@/lib/utils"

function StatusDot({ status }: { status: ConnectionStatus }) {
  return (
    <span
      className={cn(
        "inline-block h-2 w-2 rounded-full",
        status === "connected" && "bg-scanner-green",
        status === "reconnecting" && "bg-scanner-yellow animate-pulse",
        status === "disconnected" && "bg-scanner-red"
      )}
      aria-label={status}
    />
  )
}

export function StatusBar() {
  const connectionStatus = useSpreadStore((s) => s.connectionStatus)
  const spreads = useSpreadStore((s) => s.spreads)
  const alertConfig = useSpreadStore((s) => s.alertConfig)

  // Unique symbols tracked
  const uniqueSymbols = new Set(spreads.map((s) => s.symbol))
  const pairsTracked = uniqueSymbols.size
  const aboveThreshold = spreads.filter(
    (s) => s.spreadPct >= alertConfig.threshold
  ).length

  // Overall status
  const statuses = EXCHANGES.map((e) => connectionStatus[e])
  const allConnected = statuses.every((s) => s === "connected")
  const allDisconnected = statuses.every((s) => s === "disconnected")

  const overallStatus: ConnectionStatus = allConnected
    ? "connected"
    : allDisconnected
      ? "disconnected"
      : "reconnecting"

  const overallLabel =
    overallStatus === "connected"
      ? "Live"
      : overallStatus === "reconnecting"
        ? "Connecting..."
        : "Offline"

  return (
    <header className="flex h-10 items-center justify-between border-b border-scanner-border bg-scanner-surface px-4 text-xs">
      {/* Left: overall status */}
      <div className="flex items-center gap-2">
        <StatusDot status={overallStatus} />
        <span
          className={cn(
            "font-medium",
            overallStatus === "connected"
              ? "text-scanner-green"
              : overallStatus === "reconnecting"
                ? "text-scanner-yellow"
                : "text-scanner-red"
          )}
        >
          {overallLabel}
        </span>
      </div>

      {/* Center: pair stats */}
      <div className="flex items-center gap-4 text-scanner-text-muted">
        <span>
          <span className="text-scanner-text-primary font-mono">{pairsTracked}</span>{" "}
          pairs tracked
        </span>
        <span className="text-scanner-border">|</span>
        <span>
          <span
            className={cn(
              "font-mono",
              aboveThreshold > 0 ? "text-scanner-red" : "text-scanner-text-primary"
            )}
          >
            {aboveThreshold}
          </span>{" "}
          above {alertConfig.threshold.toFixed(1)}%
        </span>
      </div>

      {/* Right: per-exchange status */}
      <div className="flex items-center gap-3">
        {EXCHANGES.map((exchange) => (
          <div key={exchange} className="flex items-center gap-1.5">
            <StatusDot status={connectionStatus[exchange]} />
            <span className="text-scanner-text-muted">{EXCHANGE_LABELS[exchange]}</span>
          </div>
        ))}
      </div>
    </header>
  )
}
