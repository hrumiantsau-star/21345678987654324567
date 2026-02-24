"use client"

import { ExchangeManager } from "@/components/exchange-manager"
import { StatusBar } from "@/components/status-bar"
import { FilterBar } from "@/components/filter-bar"
import { SpreadTable } from "@/components/spread-table"
import { SpreadChart } from "@/components/spread-chart"
import { AlertsPanel } from "@/components/alerts-panel"
import { Activity } from "lucide-react"

export default function ScannerPage() {
  return (
    <main className="flex h-screen flex-col overflow-hidden bg-scanner-bg">
      {/* Headless exchange collector orchestrator */}
      <ExchangeManager />

      {/* Status bar */}
      <StatusBar />

      {/* Header */}
      <div className="flex items-center justify-between border-b border-scanner-border px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-scanner-accent/10">
            <Activity className="h-4 w-4 text-scanner-accent" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-scanner-text-primary leading-tight">
              Spread Scanner
            </h1>
            <p className="text-[11px] text-scanner-text-muted">
              Real-time crypto futures spread monitor
            </p>
          </div>
        </div>
        <div className="text-[10px] text-scanner-text-muted font-mono">
          MEXC / Bybit / Bitget / Gate.io
        </div>
      </div>

      {/* Filters */}
      <FilterBar />

      {/* Main table (flex-1 fills remaining space) */}
      <SpreadTable />

      {/* Alerts panel (collapsible) */}
      <AlertsPanel />

      {/* Spread chart dialog */}
      <SpreadChart />
    </main>
  )
}
