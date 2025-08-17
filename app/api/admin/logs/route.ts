import { type NextRequest, NextResponse } from "next/server"
import { requestLogger } from "@/lib/monitoring"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const type = searchParams.get("type") || "recent"
    const limit = Number.parseInt(searchParams.get("limit") || "100")

    let logs
    switch (type) {
      case "errors":
        logs = requestLogger.getErrorLogs(limit)
        break
      case "metrics":
        return NextResponse.json(requestLogger.getMetrics())
      default:
        logs = requestLogger.getRecentLogs(limit)
    }

    return NextResponse.json({
      success: true,
      data: logs,
      count: logs.length,
    })
  } catch (error) {
    console.error("Logs API error:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch logs" }, { status: 500 })
  }
}
