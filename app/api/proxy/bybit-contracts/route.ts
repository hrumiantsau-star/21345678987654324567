import { NextResponse } from "next/server"

export async function GET() {
  try {
    const res = await fetch(
      "https://api.bybit.com/v5/market/instruments-info?category=linear&limit=500",
      { next: { revalidate: 600 } }
    )
    const data = await res.json()

    if (data.result?.list && Array.isArray(data.result.list)) {
      const listings = data.result.list
        .filter(
          (item: { symbol?: string; contractType?: string; status?: string }) =>
            item.symbol &&
            item.symbol.endsWith("USDT") &&
            item.contractType === "LinearPerpetual" &&
            item.status === "Trading"
        )
        .map(
          (item: { symbol: string; launchTime?: string | number }) => ({
            exchange: "Bybit",
            symbol: item.symbol,
            listedAt: Number(item.launchTime ?? 0),
          })
        )

      return NextResponse.json({ listings })
    }

    return NextResponse.json({ listings: [] })
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch Bybit contracts", listings: [] },
      { status: 500 }
    )
  }
}

