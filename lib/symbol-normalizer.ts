import type { Exchange } from "./types"

/**
 * Normalize exchange-specific symbol format to universal "BTC/USDT" format.
 * MEXC: BTC_USDT -> BTC/USDT
 * Bybit: BTCUSDT -> BTC/USDT
 * Bitget: BTCUSDT -> BTC/USDT
 * GateIO: BTC_USDT -> BTC/USDT
 */

const QUOTE_CURRENCIES = ["USDT", "USDC", "USD", "BUSD"]

export function normalizeSymbol(rawSymbol: string, exchange: Exchange): string | null {
  try {
    let symbol = rawSymbol.trim().toUpperCase()

    if (exchange === "MEXC" || exchange === "GateIO") {
      // These use underscore format: BTC_USDT
      const parts = symbol.split("_")
      if (parts.length === 2) {
        return `${parts[0]}/${parts[1]}`
      }
      return null
    }

    if (exchange === "Bybit" || exchange === "Bitget") {
      // These use concatenated format: BTCUSDT
      // Need to find where base ends and quote begins
      for (const quote of QUOTE_CURRENCIES) {
        if (symbol.endsWith(quote)) {
          const base = symbol.slice(0, symbol.length - quote.length)
          if (base.length > 0) {
            return `${base}/${quote}`
          }
        }
      }
      return null
    }

    return null
  } catch {
    return null
  }
}

/**
 * Extract only the base currency from a normalized symbol.
 * "BTC/USDT" -> "BTC"
 */
export function getBaseCurrency(normalizedSymbol: string): string {
  return normalizedSymbol.split("/")[0] || normalizedSymbol
}

/**
 * Check if a symbol is a USDT perpetual future (what we want to track).
 */
export function isUsdtPerp(normalizedSymbol: string): boolean {
  return normalizedSymbol.endsWith("/USDT")
}
