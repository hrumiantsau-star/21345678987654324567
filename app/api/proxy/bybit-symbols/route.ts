import { NextResponse } from "next/server"

export async function GET() {
  try {
    const res = await fetch(
      "https://api.bybit.com/v5/market/instruments-info?category=linear&limit=500",
      { next: { revalidate: 300 } }
    )
    const data = await res.json()

    if (data.result?.list) {
      const symbols = data.result.list
        .filter((item: { symbol: string; status: string }) =>
          item.status === "Trading" && item.symbol.endsWith("USDT")
        )
        .map((item: { symbol: string }) => item.symbol)
      return NextResponse.json({ symbols })
    }

    return NextResponse.json({ symbols: [] })
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to fetch Bybit symbols", symbols: [] },
      { status: 500 }
    )
  }
}
