import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { botToken, chatId, message } = await request.json()

    if (!botToken || !chatId || !message) {
      return NextResponse.json(
        { error: "Missing required fields: botToken, chatId, message" },
        { status: 400 }
      )
    }

    const telegramUrl = `https://api.telegram.org/bot${botToken}/sendMessage`

    const res = await fetch(telegramUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: "HTML",
      }),
    })

    const data = await res.json()

    if (!data.ok) {
      return NextResponse.json(
        { error: data.description || "Telegram API error" },
        { status: 400 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to send Telegram message" },
      { status: 500 }
    )
  }
}
