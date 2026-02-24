import { NextResponse } from "next/server"

export async function GET() {
  try {
    const res = await fetch(
      "https://api.bitget.com/api/v2/mix/market/tickers?productType=USDT-FUTURES",
      { next: { revalidate: 300 } }
    )
    const data = await res.json()

    if (data.data && Array.isArray(data.data)) {
      const symbols = data.data
        .filter((item: { symbol: string }) => item.symbol.endsWith("USDT"))
        .map((item: { symbol: string }) => item.symbol)
      return NextResponse.json({ symbols })
    }

    return NextResponse.json({ symbols: [] })
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to fetch Bitget symbols", symbols: [] },
      { status: 500 }
    )
  }
}
