"use client"

import { useEffect, useRef, useCallback } from "react"
import { useSpreadStore } from "@/hooks/use-spread-store"
import { calculateSpreads } from "@/lib/spread-engine"
import {
  HISTORY_SAMPLE_INTERVAL_MS,
  ALERT_COOLDOWN_MS,
  EXCHANGES,
} from "@/lib/constants"
import type { SpreadHistoryPoint, AlertLogEntry } from "@/lib/types"

/**
 * Hook that runs the spread calculation engine at the user-configured refresh interval.
 * Also manages spread history sampling and alert triggering.
 */
export function useSpreadEngine() {
  const lastHistorySample = useRef(0)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const refreshInterval = useSpreadStore((s) => s.filters.refreshInterval)

  const tick = useCallback(() => {
    const state = useSpreadStore.getState()
    const { prices, filters, alertConfig, alertCooldowns } = state

    // Calculate spreads using all enabled exchanges
    const enabledExchanges = filters.exchanges.length > 0 ? filters.exchanges : [...EXCHANGES]
    const newSpreads = calculateSpreads(prices, enabledExchanges)

    // Preserve previous spread values for flash detection
    const prevSpreadsMap = new Map(
      state.spreads.map((s) => [s.id, s.spreadPct])
    )
    for (const spread of newSpreads) {
      spread.prevSpreadPct = prevSpreadsMap.get(spread.id)
    }

    state.setSpreads(newSpreads)

    // Sample history every 5 seconds
    const now = Date.now()
    if (now - lastHistorySample.current >= HISTORY_SAMPLE_INTERVAL_MS) {
      lastHistorySample.current = now
      for (const spread of newSpreads) {
        if (spread.spreadPct > 0.05) {
          const point: SpreadHistoryPoint = {
            time: now,
            spreadPct: spread.spreadPct,
            priceA: spread.priceA,
            priceB: spread.priceB,
          }
          state.addHistoryPoint(spread.id, point)
        }
      }
    }

    // Check alerts
    if (alertConfig.enabled && alertConfig.telegramBotToken && alertConfig.telegramChatId) {
      for (const spread of newSpreads) {
        if (spread.spreadPct >= alertConfig.threshold) {
          const lastAlert = alertCooldowns.get(spread.id) || 0
          if (now - lastAlert >= ALERT_COOLDOWN_MS) {
            sendTelegramAlert(alertConfig.telegramBotToken, alertConfig.telegramChatId, spread)
            state.setAlertCooldown(spread.id, now)
            const logEntry: AlertLogEntry = {
              id: `${spread.id}-${now}`,
              symbol: spread.symbol,
              exchangeA: spread.exchangeA,
              exchangeB: spread.exchangeB,
              spreadPct: spread.spreadPct,
              timestamp: now,
            }
            state.addAlertLog(logEntry)
          }
        }
      }
    }
  }, [])

  useEffect(() => {
    // Clear existing interval when refreshInterval changes
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
    }

    // Run once immediately, then at the configured interval
    tick()
    intervalRef.current = setInterval(tick, refreshInterval)

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [refreshInterval, tick])
}

async function sendTelegramAlert(
  botToken: string,
  chatId: string,
  spread: { symbol: string; exchangeA: string; exchangeB: string; spreadPct: number; priceA: number; priceB: number }
) {
  try {
    const message = [
      `SPREAD ALERT`,
      `Pair: ${spread.symbol}`,
      `Exchanges: ${spread.exchangeA} -> ${spread.exchangeB}`,
      `Spread: ${spread.spreadPct.toFixed(2)}%`,
      `${spread.exchangeA}: $${spread.priceA.toLocaleString()} | ${spread.exchangeB}: $${spread.priceB.toLocaleString()}`,
      `Time: ${new Date().toISOString().split("T")[1]?.split(".")[0]} UTC`,
    ].join("\n")

    await fetch("/api/telegram", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ botToken, chatId, message }),
    })
  } catch {
    // Silently fail - don't crash the engine
  }
}
