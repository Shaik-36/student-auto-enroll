import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { broadcastEvent } from "../stream/route"
import { redactPII } from "@/lib/utils"

const EventSchema = z.object({
  type: z.enum(["nav", "fill", "click", "upload", "pause", "error", "screenshot", "status"]),
  data: z.any(),
  timestamp: z.string().optional(),
})

const EventsRequestSchema = z.object({
  events: z.array(EventSchema),
  workerToken: z.string(),
})

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { id } = params
    const body = await request.json()
    const { events, workerToken } = EventsRequestSchema.parse(body)

    // Verify worker token (basic auth)
    const expectedToken = process.env.WORKER_AUTH_TOKEN
    if (!expectedToken || workerToken !== expectedToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Broadcast each event to connected SSE clients
    for (const event of events) {
      console.log(
        "Broadcasting event:",
        redactPII({
          enrollmentId: id,
          type: event.type,
          timestamp: event.timestamp || new Date().toISOString(),
        }),
      )

      broadcastEvent(id, {
        type: event.type,
        data: event.data,
        timestamp: event.timestamp || new Date().toISOString(),
      })
    }

    return NextResponse.json({ success: true, processed: events.length })
  } catch (error) {
    console.error("Events processing error:", redactPII(error))

    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid event data", details: error.errors }, { status: 400 })
    }

    return NextResponse.json({ error: "Failed to process events" }, { status: 500 })
  }
}
