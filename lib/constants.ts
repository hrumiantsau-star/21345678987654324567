import type { Exchange, AlertConfig, FilterState } from "./types"

export const EXCHANGES: Exchange[] = ["MEXC", "Bybit", "Bitget", "GateIO"]

export const EXCHANGE_LABELS: Record<Exchange, string> = {
  MEXC: "MEXC",
  Bybit: "Bybit",
  Bitget: "Bitget",
  GateIO: "Gate.io",
}

export const EXCHANGE_WS_URLS: Record<Exchange, string> = {
  MEXC: "wss://contract.mexc.com/edge",
  Bybit: "wss://stream.bybit.com/v5/public/linear",
  Bitget: "wss://ws.bitget.com/v2/ws/public",
  GateIO: "wss://fx-ws.gateio.ws/v4/ws/usdt",
}

export const EXCHANGE_REST_URLS: Record<Exchange, string> = {
  MEXC: "https://contract.mexc.com/api/v1/contract/detail",
  Bybit: "https://api.bybit.com/v5/market/instruments-info?category=linear&limit=500",
  Bitget: "https://api.bitget.com/api/v2/mix/market/tickers?productType=USDT-FUTURES",
  GateIO: "https://api.gateio.ws/api/v4/futures/usdt/contracts",
}

export const SPREAD_COLORS = {
  low: { threshold: 1, color: "#94A3B8", label: "< 1%" },
  medium: { threshold: 2, color: "#F59E0B", label: "1-2%" },
  high: { threshold: 3, color: "#F97316", label: "2-3%" },
  critical: { threshold: Infinity, color: "#EF4444", label: "> 3%" },
} as const

export function getSpreadColor(spreadPct: number): string {
  if (spreadPct < 1) return SPREAD_COLORS.low.color
  if (spreadPct < 2) return SPREAD_COLORS.medium.color
  if (spreadPct < 3) return SPREAD_COLORS.high.color
  return SPREAD_COLORS.critical.color
}

export function getSpreadColorClass(spreadPct: number): string {
  if (spreadPct < 1) return "text-scanner-muted"
  if (spreadPct < 2) return "text-scanner-yellow"
  if (spreadPct < 3) return "text-scanner-orange"
  return "text-scanner-red"
}

export const STALE_THRESHOLD_MS = 5000 // 5 seconds
export const CALCULATION_STALE_MS = 3000 // 3 seconds - skip calculation if older
export const SPREAD_CALC_INTERVAL_MS = 500
export const HISTORY_SAMPLE_INTERVAL_MS = 5000 // sample every 5s for history
export const HISTORY_MAX_AGE_MS = 24 * 60 * 60 * 1000 // 24 hours
export const ALERT_COOLDOWN_MS = 5 * 60 * 1000 // 5 minutes
export const MAX_ALERT_LOG = 20
export const MAX_SYMBOLS_PER_EXCHANGE = 150

export const REFRESH_INTERVAL_OPTIONS = [
  { label: "10s", value: 10_000 },
  { label: "30s", value: 30_000 },
  { label: "1m", value: 60_000 },
  { label: "5m", value: 300_000 },
] as const

export const DEFAULT_FILTER: FilterState = {
  minSpread: 0,
  maxSpread: null,
  minListingAgeDays: null,
  maxListingAgeDays: null,
  exchanges: [...EXCHANGES],
  symbolSearch: "",
  requireAllExchanges: false,
  refreshInterval: 10_000,
}

export const DEFAULT_ALERT_CONFIG: AlertConfig = {
  threshold: 3.0,
  telegramBotToken: "",
  telegramChatId: "",
  enabled: false,
}

export const RECONNECT_BASE_DELAY = 1000
export const RECONNECT_MAX_DELAY = 30000

export const SCANNER_THEME = {
  bg: "#0F172A",
  surface: "#1E293B",
  surfaceHover: "#273548",
  border: "#334155",
  textPrimary: "#F1F5F9",
  textMuted: "#94A3B8",
  green: "#10B981",
  yellow: "#F59E0B",
  orange: "#F97316",
  red: "#EF4444",
  accent: "#3B82F6",
} as const
