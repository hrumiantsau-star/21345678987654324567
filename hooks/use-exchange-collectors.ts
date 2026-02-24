"use client"

import { useEffect, useRef, useCallback } from "react"
import { useSpreadStore } from "@/hooks/use-spread-store"
import { normalizeSymbol, isUsdtPerp } from "@/lib/symbol-normalizer"
import { EXCHANGE_WS_URLS, RECONNECT_BASE_DELAY, RECONNECT_MAX_DELAY, MAX_SYMBOLS_PER_EXCHANGE } from "@/lib/constants"
import type { Exchange, ExchangePrice } from "@/lib/types"

/**
 * MEXC Futures WebSocket Collector
 * Endpoint: wss://contract.mexc.com/edge
 * Subscribes to all tickers via single "sub.tickers" message.
 * Receives push.tickers with array of all ticker data.
 */
export function useMexcCollector() {
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectDelay = useRef(RECONNECT_BASE_DELAY)
  const reconnectTimer = useRef<ReturnType<typeof setTimeout>>()
  const pingTimer = useRef<ReturnType<typeof setInterval>>()
  const mountedRef = useRef(true)
  const updatePrice = useSpreadStore((s) => s.updatePrice)
  const setConnectionStatus = useSpreadStore((s) => s.setConnectionStatus)

  const exchange: Exchange = "MEXC"

  const connect = useCallback(() => {
    if (!mountedRef.current) return
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    setConnectionStatus(exchange, "reconnecting")

    try {
      const ws = new WebSocket(EXCHANGE_WS_URLS.MEXC)
      wsRef.current = ws

      ws.onopen = () => {
        if (!mountedRef.current) { ws.close(); return }
        setConnectionStatus(exchange, "connected")
        reconnectDelay.current = RECONNECT_BASE_DELAY

        // Subscribe to all tickers at once
        ws.send(JSON.stringify({ method: "sub.tickers", param: {} }))

        // Ping every 15s
        pingTimer.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ method: "ping" }))
          }
        }, 15000)
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          if (msg.channel === "push.tickers" && msg.data) {
            const now = Date.now()
            const tickers = Array.isArray(msg.data) ? msg.data : [msg.data]
            for (const ticker of tickers) {
              const rawSymbol = ticker.symbol
              if (!rawSymbol) continue
              const normalized = normalizeSymbol(rawSymbol, exchange)
              if (!normalized || !isUsdtPerp(normalized)) continue

              const price: ExchangePrice = {
                symbol: normalized,
                exchange,
                lastPrice: parseFloat(ticker.lastPrice) || parseFloat(ticker.last) || 0,
                bid: parseFloat(ticker.bid1) || 0,
                ask: parseFloat(ticker.ask1) || 0,
                timestamp: now,
              }
              if (price.lastPrice > 0) {
                updatePrice(`${exchange}:${normalized}`, price)
              }
            }
          }
        } catch { /* ignore parse errors */ }
      }

      ws.onclose = () => {
        if (pingTimer.current) clearInterval(pingTimer.current)
        setConnectionStatus(exchange, "disconnected")
        scheduleReconnect()
      }

      ws.onerror = () => {
        ws.close()
      }
    } catch {
      setConnectionStatus(exchange, "disconnected")
      scheduleReconnect()
    }
  }, [updatePrice, setConnectionStatus])

  const scheduleReconnect = useCallback(() => {
    if (!mountedRef.current) return
    reconnectTimer.current = setTimeout(() => {
      reconnectDelay.current = Math.min(reconnectDelay.current * 2, RECONNECT_MAX_DELAY)
      connect()
    }, reconnectDelay.current)
  }, [connect])

  useEffect(() => {
    mountedRef.current = true
    connect()
    return () => {
      mountedRef.current = false
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
      if (pingTimer.current) clearInterval(pingTimer.current)
      if (wsRef.current) {
        wsRef.current.onclose = null
        wsRef.current.close()
      }
      setConnectionStatus(exchange, "disconnected")
    }
  }, [connect, setConnectionStatus])
}

/**
 * Bybit V5 Linear WebSocket Collector
 * Endpoint: wss://stream.bybit.com/v5/public/linear
 * Must first fetch available symbols from REST, then subscribe in batches.
 */
export function useBybitCollector() {
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectDelay = useRef(RECONNECT_BASE_DELAY)
  const reconnectTimer = useRef<ReturnType<typeof setTimeout>>()
  const pingTimer = useRef<ReturnType<typeof setInterval>>()
  const mountedRef = useRef(true)
  const symbolsRef = useRef<string[]>([])
  const updatePrice = useSpreadStore((s) => s.updatePrice)
  const setConnectionStatus = useSpreadStore((s) => s.setConnectionStatus)

  const exchange: Exchange = "Bybit"

  const fetchSymbols = useCallback(async () => {
    try {
      const res = await fetch("/api/proxy/bybit-symbols")
      const data = await res.json()
      if (data.symbols && Array.isArray(data.symbols)) {
        symbolsRef.current = data.symbols.slice(0, MAX_SYMBOLS_PER_EXCHANGE)
      }
    } catch {
      // Fallback: use a set of common symbols
      symbolsRef.current = [
        "BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT",
        "DOGEUSDT", "ADAUSDT", "AVAXUSDT", "DOTUSDT", "MATICUSDT",
        "LINKUSDT", "UNIUSDT", "LTCUSDT", "ATOMUSDT", "NEARUSDT",
        "ARBUSDT", "OPUSDT", "SUIUSDT", "APTUSDT", "PEPEUSDT",
        "WIFUSDT", "FILUSDT", "FTMUSDT", "AAVEUSDT", "MKRUSDT",
        "RUNEUSDT", "INJUSDT", "TIAUSDT", "SEIUSDT", "JUPUSDT",
      ]
    }
  }, [])

  const connect = useCallback(async () => {
    if (!mountedRef.current) return
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    setConnectionStatus(exchange, "reconnecting")

    if (symbolsRef.current.length === 0) {
      await fetchSymbols()
    }

    try {
      const ws = new WebSocket(EXCHANGE_WS_URLS.Bybit)
      wsRef.current = ws

      ws.onopen = () => {
        if (!mountedRef.current) { ws.close(); return }
        setConnectionStatus(exchange, "connected")
        reconnectDelay.current = RECONNECT_BASE_DELAY

        // Subscribe in batches of 10
        const symbols = symbolsRef.current
        for (let i = 0; i < symbols.length; i += 10) {
          const batch = symbols.slice(i, i + 10).map((s) => `tickers.${s}`)
          ws.send(JSON.stringify({ op: "subscribe", args: batch }))
        }

        // Ping every 20s
        pingTimer.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ op: "ping" }))
          }
        }, 20000)
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          if (msg.topic && msg.topic.startsWith("tickers.") && msg.data) {
            const d = msg.data
            const rawSymbol = d.symbol || msg.topic.replace("tickers.", "")
            const normalized = normalizeSymbol(rawSymbol, exchange)
            if (!normalized || !isUsdtPerp(normalized)) return

            const price: ExchangePrice = {
              symbol: normalized,
              exchange,
              lastPrice: parseFloat(d.lastPrice) || 0,
              bid: parseFloat(d.bid1Price) || 0,
              ask: parseFloat(d.ask1Price) || 0,
              timestamp: Date.now(),
            }
            if (price.lastPrice > 0) {
              updatePrice(`${exchange}:${normalized}`, price)
            }
          }
        } catch { /* ignore */ }
      }

      ws.onclose = () => {
        if (pingTimer.current) clearInterval(pingTimer.current)
        setConnectionStatus(exchange, "disconnected")
        scheduleReconnect()
      }

      ws.onerror = () => {
        ws.close()
      }
    } catch {
      setConnectionStatus(exchange, "disconnected")
      scheduleReconnect()
    }
  }, [updatePrice, setConnectionStatus, fetchSymbols])

  const scheduleReconnect = useCallback(() => {
    if (!mountedRef.current) return
    reconnectTimer.current = setTimeout(() => {
      reconnectDelay.current = Math.min(reconnectDelay.current * 2, RECONNECT_MAX_DELAY)
      connect()
    }, reconnectDelay.current)
  }, [connect])

  useEffect(() => {
    mountedRef.current = true
    connect()
    return () => {
      mountedRef.current = false
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
      if (pingTimer.current) clearInterval(pingTimer.current)
      if (wsRef.current) {
        wsRef.current.onclose = null
        wsRef.current.close()
      }
      setConnectionStatus(exchange, "disconnected")
    }
  }, [connect, setConnectionStatus])
}

/**
 * Bitget V2 WebSocket Collector
 * Endpoint: wss://ws.bitget.com/v2/ws/public
 * Must fetch instruments, subscribe in batches.
 */
export function useBitgetCollector() {
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectDelay = useRef(RECONNECT_BASE_DELAY)
  const reconnectTimer = useRef<ReturnType<typeof setTimeout>>()
  const pingTimer = useRef<ReturnType<typeof setInterval>>()
  const mountedRef = useRef(true)
  const symbolsRef = useRef<string[]>([])
  const updatePrice = useSpreadStore((s) => s.updatePrice)
  const setConnectionStatus = useSpreadStore((s) => s.setConnectionStatus)

  const exchange: Exchange = "Bitget"

  const fetchSymbols = useCallback(async () => {
    try {
      const res = await fetch("/api/proxy/bitget-symbols")
      const data = await res.json()
      if (data.symbols && Array.isArray(data.symbols)) {
        symbolsRef.current = data.symbols.slice(0, MAX_SYMBOLS_PER_EXCHANGE)
      }
    } catch {
      symbolsRef.current = [
        "BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT",
        "DOGEUSDT", "ADAUSDT", "AVAXUSDT", "DOTUSDT", "MATICUSDT",
        "LINKUSDT", "UNIUSDT", "LTCUSDT", "ATOMUSDT", "NEARUSDT",
        "ARBUSDT", "OPUSDT", "SUIUSDT", "APTUSDT", "PEPEUSDT",
      ]
    }
  }, [])

  const connect = useCallback(async () => {
    if (!mountedRef.current) return
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    setConnectionStatus(exchange, "reconnecting")

    if (symbolsRef.current.length === 0) {
      await fetchSymbols()
    }

    try {
      const ws = new WebSocket(EXCHANGE_WS_URLS.Bitget)
      wsRef.current = ws

      ws.onopen = () => {
        if (!mountedRef.current) { ws.close(); return }
        setConnectionStatus(exchange, "connected")
        reconnectDelay.current = RECONNECT_BASE_DELAY

        // Subscribe in batches of 10
        const symbols = symbolsRef.current
        for (let i = 0; i < symbols.length; i += 10) {
          const batch = symbols.slice(i, i + 10).map((s) => ({
            instType: "USDT-FUTURES",
            channel: "ticker",
            instId: s,
          }))
          ws.send(JSON.stringify({ op: "subscribe", args: batch }))
        }

        // Ping every 25s - Bitget expects string "ping"
        pingTimer.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send("ping")
          }
        }, 25000)
      }

      ws.onmessage = (event) => {
        try {
          // Bitget sends "pong" as string response
          if (event.data === "pong") return

          const msg = JSON.parse(event.data)
          if (msg.action === "snapshot" || msg.action === "update") {
            if (msg.data && Array.isArray(msg.data)) {
              for (const d of msg.data) {
                const rawSymbol = d.instId || ""
                const normalized = normalizeSymbol(rawSymbol, exchange)
                if (!normalized || !isUsdtPerp(normalized)) continue

                const price: ExchangePrice = {
                  symbol: normalized,
                  exchange,
                  lastPrice: parseFloat(d.lastPr) || parseFloat(d.last) || 0,
                  bid: parseFloat(d.bidPr) || parseFloat(d.bestBid) || 0,
                  ask: parseFloat(d.askPr) || parseFloat(d.bestAsk) || 0,
                  timestamp: Date.now(),
                }
                if (price.lastPrice > 0) {
                  updatePrice(`${exchange}:${normalized}`, price)
                }
              }
            }
          }
        } catch { /* ignore */ }
      }

      ws.onclose = () => {
        if (pingTimer.current) clearInterval(pingTimer.current)
        setConnectionStatus(exchange, "disconnected")
        scheduleReconnect()
      }

      ws.onerror = () => {
        ws.close()
      }
    } catch {
      setConnectionStatus(exchange, "disconnected")
      scheduleReconnect()
    }
  }, [updatePrice, setConnectionStatus, fetchSymbols])

  const scheduleReconnect = useCallback(() => {
    if (!mountedRef.current) return
    reconnectTimer.current = setTimeout(() => {
      reconnectDelay.current = Math.min(reconnectDelay.current * 2, RECONNECT_MAX_DELAY)
      connect()
    }, reconnectDelay.current)
  }, [connect])

  useEffect(() => {
    mountedRef.current = true
    connect()
    return () => {
      mountedRef.current = false
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
      if (pingTimer.current) clearInterval(pingTimer.current)
      if (wsRef.current) {
        wsRef.current.onclose = null
        wsRef.current.close()
      }
      setConnectionStatus(exchange, "disconnected")
    }
  }, [connect, setConnectionStatus])
}

/**
 * Gate.io Futures V4 WebSocket Collector
 * Endpoint: wss://fx-ws.gateio.ws/v4/ws/usdt
 * Must fetch contracts, subscribe in batches.
 */
export function useGateioCollector() {
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectDelay = useRef(RECONNECT_BASE_DELAY)
  const reconnectTimer = useRef<ReturnType<typeof setTimeout>>()
  const pingTimer = useRef<ReturnType<typeof setInterval>>()
  const mountedRef = useRef(true)
  const symbolsRef = useRef<string[]>([])
  const updatePrice = useSpreadStore((s) => s.updatePrice)
  const setConnectionStatus = useSpreadStore((s) => s.setConnectionStatus)

  const exchange: Exchange = "GateIO"

  const fetchSymbols = useCallback(async () => {
    try {
      const res = await fetch("/api/proxy/gateio-symbols")
      const data = await res.json()
      if (data.symbols && Array.isArray(data.symbols)) {
        symbolsRef.current = data.symbols.slice(0, MAX_SYMBOLS_PER_EXCHANGE)
      }
    } catch {
      symbolsRef.current = [
        "BTC_USDT", "ETH_USDT", "SOL_USDT", "BNB_USDT", "XRP_USDT",
        "DOGE_USDT", "ADA_USDT", "AVAX_USDT", "DOT_USDT", "MATIC_USDT",
        "LINK_USDT", "UNI_USDT", "LTC_USDT", "ATOM_USDT", "NEAR_USDT",
        "ARB_USDT", "OP_USDT", "SUI_USDT", "APT_USDT", "PEPE_USDT",
      ]
    }
  }, [])

  const connect = useCallback(async () => {
    if (!mountedRef.current) return
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    setConnectionStatus(exchange, "reconnecting")

    if (symbolsRef.current.length === 0) {
      await fetchSymbols()
    }

    try {
      const ws = new WebSocket(EXCHANGE_WS_URLS.GateIO)
      wsRef.current = ws

      ws.onopen = () => {
        if (!mountedRef.current) { ws.close(); return }
        setConnectionStatus(exchange, "connected")
        reconnectDelay.current = RECONNECT_BASE_DELAY

        // Gate.io uses "futures.tickers" channel, subscribe to all at once
        const now = Math.floor(Date.now() / 1000)
        ws.send(
          JSON.stringify({
            time: now,
            channel: "futures.tickers",
            event: "subscribe",
            payload: symbolsRef.current,
          })
        )

        // Ping every 15s
        pingTimer.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                time: Math.floor(Date.now() / 1000),
                channel: "futures.ping",
              })
            )
          }
        }, 15000)
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          if (msg.channel === "futures.tickers" && msg.event === "update") {
            const results = Array.isArray(msg.result) ? msg.result : [msg.result]
            for (const d of results) {
              const rawSymbol = d.contract || ""
              const normalized = normalizeSymbol(rawSymbol, exchange)
              if (!normalized || !isUsdtPerp(normalized)) continue

              const price: ExchangePrice = {
                symbol: normalized,
                exchange,
                lastPrice: parseFloat(d.last) || 0,
                bid: parseFloat(d.highest_bid) || 0,
                ask: parseFloat(d.lowest_ask) || 0,
                timestamp: Date.now(),
              }
              if (price.lastPrice > 0) {
                updatePrice(`${exchange}:${normalized}`, price)
              }
            }
          }
        } catch { /* ignore */ }
      }

      ws.onclose = () => {
        if (pingTimer.current) clearInterval(pingTimer.current)
        setConnectionStatus(exchange, "disconnected")
        scheduleReconnect()
      }

      ws.onerror = () => {
        ws.close()
      }
    } catch {
      setConnectionStatus(exchange, "disconnected")
      scheduleReconnect()
    }
  }, [updatePrice, setConnectionStatus, fetchSymbols])

  const scheduleReconnect = useCallback(() => {
    if (!mountedRef.current) return
    reconnectTimer.current = setTimeout(() => {
      reconnectDelay.current = Math.min(reconnectDelay.current * 2, RECONNECT_MAX_DELAY)
      connect()
    }, reconnectDelay.current)
  }, [connect])

  useEffect(() => {
    mountedRef.current = true
    connect()
    return () => {
      mountedRef.current = false
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
      if (pingTimer.current) clearInterval(pingTimer.current)
      if (wsRef.current) {
        wsRef.current.onclose = null
        wsRef.current.close()
      }
      setConnectionStatus(exchange, "disconnected")
    }
  }, [connect, setConnectionStatus])
}
