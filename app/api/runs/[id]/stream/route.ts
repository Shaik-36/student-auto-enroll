import type { NextRequest } from "next/server"
import { getEnrollmentsCollection } from "@/lib/database"

// Store active SSE connections
const connections = new Map<string, ReadableStreamDefaultController>()

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const { id } = params

  // Verify enrollment exists
  const enrollmentsCollection = await getEnrollmentsCollection()
  const enrollment = await enrollmentsCollection.findOne({ id })

  if (!enrollment) {
    return new Response("Enrollment not found", { status: 404 })
  }

  // Create SSE stream
  const stream = new ReadableStream({
    start(controller) {
      // Store connection for this enrollment ID
      connections.set(id, controller)

      // Send initial connection message
      const initialMessage = `data: ${JSON.stringify({
        type: "connected",
        data: { enrollmentId: id, status: enrollment.status },
        timestamp: new Date().toISOString(),
      })}\n\n`

      controller.enqueue(new TextEncoder().encode(initialMessage))

      // Send current status
      const statusMessage = `data: ${JSON.stringify({
        type: "status",
        data: { status: enrollment.status },
        timestamp: new Date().toISOString(),
      })}\n\n`

      controller.enqueue(new TextEncoder().encode(statusMessage))
    },
    cancel() {
      // Clean up connection
      connections.delete(id)
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Cache-Control",
    },
  })
}

// Helper function to broadcast events to connected clients
export function broadcastEvent(enrollmentId: string, event: any) {
  const controller = connections.get(enrollmentId)
  if (controller) {
    const message = `data: ${JSON.stringify({
      ...event,
      timestamp: new Date().toISOString(),
    })}\n\n`

    try {
      controller.enqueue(new TextEncoder().encode(message))
    } catch (error) {
      console.error("Failed to send SSE message:", error)
      connections.delete(enrollmentId)
    }
  }
}
