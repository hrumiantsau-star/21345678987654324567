"use client"

import { useMexcCollector, useBybitCollector, useBitgetCollector, useGateioCollector } from "@/hooks/use-exchange-collectors"
import { useSpreadEngine } from "@/hooks/use-spread-engine"

/**
 * Headless component that orchestrates all 4 exchange WebSocket collectors
 * and the spread calculation engine. Renders nothing to the DOM.
 */
export function ExchangeManager() {
  useMexcCollector()
  useBybitCollector()
  useBitgetCollector()
  useGateioCollector()
  useSpreadEngine()

  return null
}
