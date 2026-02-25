import type { Exchange } from "./types"

function getBaseFromSymbol(symbol: string): string {
  // Normalized symbols look like "BTC/USDT"
  return symbol.split("/")[0]
}

export function getExchangeSymbolUrl(exchange: Exchange, symbol: string): string {
  const base = getBaseFromSymbol(symbol)

  switch (exchange) {
    case "Bybit":
      return `https://www.bybit.com/trade/usdt/${base}USDT`
    case "Bitget":
      return `https://www.bitget.com/futures/usdt/${base}USDT`
    case "GateIO":
      // Gate.io futures pair page
      return `https://www.gate.io/tr/futures/USDT/${base}_USDT`
    case "MEXC":
    default:
      return `https://www.mexc.com/futures/${base}_USDT?type=linear_swap`
  }
}

