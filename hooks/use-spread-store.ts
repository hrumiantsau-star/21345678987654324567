"use client"

import { create } from "zustand"
import type {
  Exchange,
  ExchangePrice,
  SpreadSnapshot,
  SpreadHistoryPoint,
  AlertConfig,
  AlertLogEntry,
  FilterState,
  SortState,
  ConnectionStatus,
  ListingInfo,
} from "@/lib/types"
import { DEFAULT_ALERT_CONFIG, DEFAULT_FILTER, MAX_ALERT_LOG, HISTORY_MAX_AGE_MS } from "@/lib/constants"

interface SpreadStoreState {
  // Price data
  prices: Map<string, ExchangePrice>
  tokenFirstSeen: Map<string, number> // key: `${exchange}:${symbol}` -> first seen timestamp
  listings: Map<string, number> // key: `${exchange}:${symbol}` -> listedAt timestamp

  // Spread data
  spreads: SpreadSnapshot[]
  spreadHistory: Map<string, SpreadHistoryPoint[]>

  // Connection
  connectionStatus: Record<Exchange, ConnectionStatus>

  // UI state
  filters: FilterState
  sort: SortState
  selectedPair: { symbol: string; exchangeA: Exchange; exchangeB: Exchange } | null

  // Alerts
  alertConfig: AlertConfig
  alertLog: AlertLogEntry[]
  alertCooldowns: Map<string, number> // pairId -> last alert timestamp

  // Actions
  updatePrice: (key: string, price: ExchangePrice) => void
  setSpreads: (spreads: SpreadSnapshot[]) => void
  addHistoryPoint: (pairId: string, point: SpreadHistoryPoint) => void
  setConnectionStatus: (exchange: Exchange, status: ConnectionStatus) => void
  setFilter: (update: Partial<FilterState>) => void
  setSort: (sort: SortState) => void
  selectPair: (pair: { symbol: string; exchangeA: Exchange; exchangeB: Exchange } | null) => void
  setAlertConfig: (config: Partial<AlertConfig>) => void
  addAlertLog: (entry: AlertLogEntry) => void
  setAlertCooldown: (pairId: string, timestamp: number) => void
  getHistory: (pairId: string) => SpreadHistoryPoint[]
  setListings: (exchange: Exchange, listings: ListingInfo[]) => void
  getTokenAgeDays: (exchange: Exchange, symbol: string) => number | null
}

function loadAlertConfig(): AlertConfig {
  if (typeof window === "undefined") return DEFAULT_ALERT_CONFIG
  try {
    const stored = localStorage.getItem("scanner-alert-config")
    if (stored) {
      return { ...DEFAULT_ALERT_CONFIG, ...JSON.parse(stored) }
    }
  } catch { /* ignore */ }
  return DEFAULT_ALERT_CONFIG
}

function saveAlertConfig(config: AlertConfig) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem("scanner-alert-config", JSON.stringify(config))
  } catch { /* ignore */ }
}

export const useSpreadStore = create<SpreadStoreState>((set, get) => ({
  prices: new Map(),
  tokenFirstSeen: new Map(),
  listings: new Map(),
  spreads: [],
  spreadHistory: new Map(),
  connectionStatus: {
    MEXC: "disconnected",
    Bybit: "disconnected",
    Bitget: "disconnected",
    GateIO: "disconnected",
  },
  filters: { ...DEFAULT_FILTER },
  sort: { field: "spreadPct", direction: "desc" },
  selectedPair: null,
  alertConfig: loadAlertConfig(),
  alertLog: [],
  alertCooldowns: new Map(),

  updatePrice: (key, price) => {
    set((state) => {
      const newPrices = new Map(state.prices)
      newPrices.set(key, price)
      const newFirstSeen = new Map(state.tokenFirstSeen)
      if (!newFirstSeen.has(key)) {
        newFirstSeen.set(key, price.timestamp)
      }
      return { prices: newPrices, tokenFirstSeen: newFirstSeen }
    })
  },

  setSpreads: (spreads) => {
    set({ spreads })
  },

  addHistoryPoint: (pairId, point) => {
    set((state) => {
      const newHistory = new Map(state.spreadHistory)
      const existing = newHistory.get(pairId) || []
      const cutoff = Date.now() - HISTORY_MAX_AGE_MS
      const filtered = existing.filter((p) => p.time > cutoff)
      filtered.push(point)
      newHistory.set(pairId, filtered)
      return { spreadHistory: newHistory }
    })
  },

  setConnectionStatus: (exchange, status) => {
    set((state) => ({
      connectionStatus: { ...state.connectionStatus, [exchange]: status },
    }))
  },

  setFilter: (update) => {
    set((state) => ({
      filters: { ...state.filters, ...update },
    }))
  },

  setSort: (sort) => {
    set({ sort })
  },

  selectPair: (pair) => {
    set({ selectedPair: pair })
  },

  setAlertConfig: (config) => {
    set((state) => {
      const newConfig = { ...state.alertConfig, ...config }
      saveAlertConfig(newConfig)
      return { alertConfig: newConfig }
    })
  },

  addAlertLog: (entry) => {
    set((state) => ({
      alertLog: [entry, ...state.alertLog].slice(0, MAX_ALERT_LOG),
    }))
  },

  setAlertCooldown: (pairId, timestamp) => {
    set((state) => {
      const newCooldowns = new Map(state.alertCooldowns)
      newCooldowns.set(pairId, timestamp)
      return { alertCooldowns: newCooldowns }
    })
  },

  getHistory: (pairId) => {
    return get().spreadHistory.get(pairId) || []
  },

  setListings: (exchange, listings) => {
    set((state) => {
      const next = new Map(state.listings)
      for (const item of listings) {
        const key = `${exchange}:${item.symbol}`
        if (!next.has(key) && item.listedAt > 0) {
          next.set(key, item.listedAt)
        }
      }
      return { listings: next }
    })
  },

  getTokenAgeDays: (exchange, symbol) => {
    const key = `${exchange}:${symbol}`
    const listedAt = get().listings.get(key)
    const refTime = listedAt ?? get().tokenFirstSeen.get(key)
    if (!refTime) return null
    const ageMs = Date.now() - refTime
    return ageMs > 0 ? ageMs / (24 * 60 * 60 * 1000) : 0
  },
}))
