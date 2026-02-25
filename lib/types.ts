export type Exchange = "MEXC" | "Bybit" | "Bitget" | "GateIO"

export type ConnectionStatus = "connected" | "disconnected" | "reconnecting"

export interface ExchangePrice {
  symbol: string // Normalized: "BTC/USDT"
  exchange: Exchange
  lastPrice: number
  bid: number
  ask: number
  timestamp: number // ms
}

export interface ListingInfo {
  exchange: Exchange
  symbol: string
  listedAt: number // ms
}

export interface SpreadSnapshot {
  id: string // `${symbol}-${exchangeA}-${exchangeB}`
  symbol: string
  exchangeA: Exchange
  exchangeB: Exchange
  priceA: number
  priceB: number
  spreadPct: number
  timestamp: number
  prevSpreadPct?: number
}

export interface SpreadHistoryPoint {
  time: number
  spreadPct: number
  priceA: number
  priceB: number
}

export interface AlertConfig {
  threshold: number // default 3.0
  telegramBotToken: string
  telegramChatId: string
  enabled: boolean
}

export interface AlertLogEntry {
  id: string
  symbol: string
  exchangeA: Exchange
  exchangeB: Exchange
  spreadPct: number
  timestamp: number
}

export interface FilterState {
  minSpread: number
  maxSpread: number | null
  minListingAgeDays: number | null
  maxListingAgeDays: number | null
  exchanges: Exchange[]
  symbolSearch: string
  requireAllExchanges: boolean
  refreshInterval: number // ms
}

export type SortField = "symbol" | "spreadPct" | "priceA" | "priceB" | "timestamp"
export type SortDirection = "asc" | "desc"

export interface SortState {
  field: SortField
  direction: SortDirection
}
