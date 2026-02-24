import { NextResponse } from "next/server"

export async function GET() {
  try {
    const res = await fetch(
      "https://api.gateio.ws/api/v4/futures/usdt/contracts",
      { next: { revalidate: 300 } }
    )
    const data = await res.json()

    if (Array.isArray(data)) {
      const symbols = data
        .filter((item: { name: string; in_delisting?: boolean }) =>
          !item.in_delisting && item.name.endsWith("_USDT")
        )
        .map((item: { name: string }) => item.name)
      return NextResponse.json({ symbols })
    }

    return NextResponse.json({ symbols: [] })
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to fetch Gate.io symbols", symbols: [] },
      { status: 500 }
    )
  }
}
