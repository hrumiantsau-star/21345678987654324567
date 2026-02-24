"use client"

import { useState } from "react"
import { useSpreadStore } from "@/hooks/use-spread-store"
import { EXCHANGE_LABELS } from "@/lib/constants"
import { Input } from "@/components/ui/input"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { ChevronDown, ChevronRight, Bell, Send, Eye, EyeOff } from "lucide-react"
import { cn } from "@/lib/utils"

export function AlertsPanel() {
  const alertConfig = useSpreadStore((s) => s.alertConfig)
  const setAlertConfig = useSpreadStore((s) => s.setAlertConfig)
  const alertLog = useSpreadStore((s) => s.alertLog)
  const [isOpen, setIsOpen] = useState(false)
  const [showToken, setShowToken] = useState(false)
  const [testStatus, setTestStatus] = useState<"idle" | "sending" | "success" | "error">("idle")

  const handleTestAlert = async () => {
    if (!alertConfig.telegramBotToken || !alertConfig.telegramChatId) return
    setTestStatus("sending")
    try {
      const res = await fetch("/api/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          botToken: alertConfig.telegramBotToken,
          chatId: alertConfig.telegramChatId,
          message: "Spread Scanner - Test Alert\nThis is a test message from your Spread Scanner.",
        }),
      })
      if (res.ok) {
        setTestStatus("success")
      } else {
        setTestStatus("error")
      }
    } catch {
      setTestStatus("error")
    }
    setTimeout(() => setTestStatus("idle"), 3000)
  }

  return (
    <div className="border-t border-scanner-border bg-scanner-surface">
      {/* Collapsible header */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center gap-2 px-4 py-2 text-xs text-scanner-text-muted hover:text-scanner-text-primary transition-colors"
      >
        {isOpen ? (
          <ChevronDown className="h-3.5 w-3.5" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5" />
        )}
        <Bell className="h-3.5 w-3.5" />
        <span className="font-medium">Telegram Alerts</span>
        {alertConfig.enabled && (
          <span className="ml-1 h-1.5 w-1.5 rounded-full bg-scanner-green" />
        )}
      </button>

      {/* Collapsible content */}
      {isOpen && (
        <div className="border-t border-scanner-border px-4 py-3">
          <div className="grid grid-cols-2 gap-4">
            {/* Left: Config */}
            <div className="flex flex-col gap-3">
              {/* Bot Token */}
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-scanner-text-muted">Bot Token</Label>
                <div className="relative">
                  <Input
                    type={showToken ? "text" : "password"}
                    placeholder="123456:ABC-DEF..."
                    value={alertConfig.telegramBotToken}
                    onChange={(e) => setAlertConfig({ telegramBotToken: e.target.value })}
                    className="h-8 bg-scanner-bg border-scanner-border text-xs text-scanner-text-primary pr-8"
                  />
                  <button
                    onClick={() => setShowToken(!showToken)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-scanner-text-muted hover:text-scanner-text-primary"
                  >
                    {showToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              {/* Chat ID */}
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-scanner-text-muted">Chat ID</Label>
                <Input
                  type="text"
                  placeholder="-1001234567890"
                  value={alertConfig.telegramChatId}
                  onChange={(e) => setAlertConfig({ telegramChatId: e.target.value })}
                  className="h-8 bg-scanner-bg border-scanner-border text-xs text-scanner-text-primary"
                />
              </div>

              {/* Threshold */}
              <div className="flex items-center gap-2">
                <Label className="text-xs text-scanner-text-muted whitespace-nowrap">
                  Threshold
                </Label>
                <Slider
                  min={0.1}
                  max={10}
                  step={0.1}
                  value={[alertConfig.threshold]}
                  onValueChange={([v]) => setAlertConfig({ threshold: v })}
                  className="flex-1"
                />
                <span className="w-12 text-right text-xs font-mono text-scanner-text-primary">
                  {alertConfig.threshold.toFixed(1)}%
                </span>
              </div>

              {/* Enable + Test */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <Switch
                    checked={alertConfig.enabled}
                    onCheckedChange={(checked) => setAlertConfig({ enabled: checked })}
                    className="data-[state=checked]:bg-scanner-green"
                  />
                  <Label className="text-xs text-scanner-text-muted">
                    {alertConfig.enabled ? "Enabled" : "Disabled"}
                  </Label>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleTestAlert}
                  disabled={!alertConfig.telegramBotToken || !alertConfig.telegramChatId || testStatus === "sending"}
                  className="h-7 px-2 text-xs text-scanner-text-muted hover:text-scanner-text-primary hover:bg-scanner-surface-hover"
                >
                  <Send className="mr-1 h-3 w-3" />
                  {testStatus === "sending"
                    ? "Sending..."
                    : testStatus === "success"
                      ? "Sent!"
                      : testStatus === "error"
                        ? "Failed"
                        : "Test Alert"}
                </Button>
              </div>
            </div>

            {/* Right: Alert log */}
            <div className="flex flex-col gap-1">
              <Label className="text-xs text-scanner-text-muted">Recent Alerts</Label>
              <div className="max-h-[140px] overflow-y-auto rounded border border-scanner-border bg-scanner-bg p-2">
                {alertLog.length === 0 ? (
                  <div className="flex items-center justify-center py-4 text-xs text-scanner-text-muted">
                    No alerts sent yet
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    {alertLog.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between text-[10px] leading-tight"
                      >
                        <span className="text-scanner-text-primary font-mono">
                          {entry.symbol}
                        </span>
                        <span className="text-scanner-text-muted">
                          {EXCHANGE_LABELS[entry.exchangeA]}/{EXCHANGE_LABELS[entry.exchangeB]}
                        </span>
                        <span
                          className={cn(
                            "font-mono font-bold",
                            entry.spreadPct >= 3 ? "text-scanner-red" : "text-scanner-yellow"
                          )}
                        >
                          {entry.spreadPct.toFixed(2)}%
                        </span>
                        <span className="text-scanner-text-muted">
                          {new Date(entry.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
