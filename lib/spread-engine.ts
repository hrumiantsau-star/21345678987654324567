import type { Exchange, ExchangePrice, SpreadSnapshot } from "./types"
import { CALCULATION_STALE_MS, EXCHANGES } from "./constants"

/**
 * Calculate all pairwise spreads from a map of prices.
 * Groups prices by normalized symbol, then for each symbol on 2+ exchanges,
 * computes all pairwise spread percentages.
 */
export function calculateSpreads(
  prices: Map<string, ExchangePrice>,
  enabledExchanges: Exchange[] = [...EXCHANGES]
): SpreadSnapshot[] {
  const now = Date.now()

  // Group prices by normalized symbol
  const bySymbol = new Map<string, ExchangePrice[]>()

  for (const price of prices.values()) {
    // Skip stale prices
    if (now - price.timestamp > CALCULATION_STALE_MS) continue
    // Skip disabled exchanges
    if (!enabledExchanges.includes(price.exchange)) continue

    const existing = bySymbol.get(price.symbol) || []
    existing.push(price)
    bySymbol.set(price.symbol, existing)
  }

  const spreads: SpreadSnapshot[] = []

  for (const [symbol, exchangePrices] of bySymbol) {
    if (exchangePrices.length < 2) continue

    // Generate all pairwise combinations
    for (let i = 0; i < exchangePrices.length; i++) {
      for (let j = i + 1; j < exchangePrices.length; j++) {
        const a = exchangePrices[i]
        const b = exchangePrices[j]

        // Use lastPrice for spread calculation
        const priceA = a.lastPrice
        const priceB = b.lastPrice

        if (priceA <= 0 || priceB <= 0) continue

        const spreadPct = (Math.abs(priceA - priceB) / Math.min(priceA, priceB)) * 100

        // Determine which exchange has the higher price
        const [exchangeHigh, exchangeLow, pHigh, pLow] =
          priceA >= priceB
            ? [a.exchange, b.exchange, priceA, priceB]
            : [b.exchange, a.exchange, priceB, priceA]

        const id = `${symbol}-${exchangeHigh}-${exchangeLow}`

        spreads.push({
          id,
          symbol,
          exchangeA: exchangeHigh,
          exchangeB: exchangeLow,
          priceA: pHigh,
          priceB: pLow,
          spreadPct,
          timestamp: Math.max(a.timestamp, b.timestamp),
        })
      }
    }
  }

  // Sort by spread descending
  spreads.sort((a, b) => b.spreadPct - a.spreadPct)

  return spreads
}
