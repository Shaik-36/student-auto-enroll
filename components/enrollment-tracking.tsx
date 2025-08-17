"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Play,
  Pause,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  Eye,
  MousePointer,
  Type,
  Upload,
  Camera,
} from "lucide-react"

interface EnrollmentEvent {
  type: "nav" | "fill" | "click" | "upload" | "pause" | "error" | "screenshot" | "status" | "connected"
  data: any
  timestamp: string
}

interface EnrollmentTrackingProps {
  enrollmentId: string
  onClose?: () => void
}

const getEventIcon = (type: string) => {
  switch (type) {
    case "nav":
      return <Eye className="h-4 w-4" />
    case "fill":
      return <Type className="h-4 w-4" />
    case "click":
      return <MousePointer className="h-4 w-4" />
    case "upload":
      return <Upload className="h-4 w-4" />
    case "pause":
      return <Pause className="h-4 w-4" />
    case "error":
      return <XCircle className="h-4 w-4" />
    case "screenshot":
      return <Camera className="h-4 w-4" />
    case "status":
      return <CheckCircle className="h-4 w-4" />
    default:
      return <Clock className="h-4 w-4" />
  }
}

const getStatusBadge = (status: string) => {
  switch (status) {
    case "queued":
      return (
        <Badge variant="secondary" className="flex items-center space-x-1">
          <Clock className="h-3 w-3" />
          <span>Queued</span>
        </Badge>
      )
    case "running":
      return (
        <Badge variant="default" className="flex items-center space-x-1">
          <Play className="h-3 w-3" />
          <span>Running</span>
        </Badge>
      )
    case "paused":
      return (
        <Badge variant="outline" className="flex items-center space-x-1">
          <Pause className="h-3 w-3" />
          <span>Paused</span>
        </Badge>
      )
    case "submitted":
      return (
        <Badge variant="default" className="bg-green-500 flex items-center space-x-1">
          <CheckCircle className="h-3 w-3" />
          <span>Submitted</span>
        </Badge>
      )
    case "confirmed":
      return (
        <Badge variant="default" className="bg-green-600 flex items-center space-x-1">
          <CheckCircle className="h-3 w-3" />
          <span>Confirmed</span>
        </Badge>
      )
    case "failed":
      return (
        <Badge variant="destructive" className="flex items-center space-x-1">
          <XCircle className="h-3 w-3" />
          <span>Failed</span>
        </Badge>
      )
    case "needs_more_info":
      return (
        <Badge variant="outline" className="flex items-center space-x-1">
          <AlertCircle className="h-3 w-3" />
          <span>Needs Info</span>
        </Badge>
      )
    default:
      return <Badge variant="secondary">{status}</Badge>
  }
}

export function EnrollmentTracking({ enrollmentId, onClose }: EnrollmentTrackingProps) {
  const [events, setEvents] = useState<EnrollmentEvent[]>([])
  const [status, setStatus] = useState<string>("connecting")
  const [screenshots, setScreenshots] = useState<string[]>([])
  const [isConnected, setIsConnected] = useState(false)

  useEffect(() => {
    const eventSource = new EventSource(`/api/runs/${enrollmentId}/stream`)

    eventSource.onopen = () => {
      setIsConnected(true)
    }

    eventSource.onmessage = (event) => {
      try {
        const data: EnrollmentEvent = JSON.parse(event.data)

        setEvents((prev) => [...prev, data])

        if (data.type === "status") {
          setStatus(data.data.status)
        }

        if (data.type === "screenshot" && data.data.url) {
          setScreenshots((prev) => [...prev, data.data.url])
        }
      } catch (error) {
        console.error("Failed to parse SSE event:", error)
      }
    }

    eventSource.onerror = () => {
      setIsConnected(false)
    }

    return () => {
      eventSource.close()
    }
  }, [enrollmentId])

  return (
    <div className="space-y-6">
      {/* Status Header */}
      <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center space-x-2">
                <span>Enrollment Progress</span>
                {getStatusBadge(status)}
              </CardTitle>
              <p className="text-sm text-muted-foreground">Enrollment ID: {enrollmentId}</p>
            </div>
            <div className="flex items-center space-x-2">
              <div className={`h-2 w-2 rounded-full ${isConnected ? "bg-green-500" : "bg-red-500"}`} />
              <span className="text-xs text-muted-foreground">{isConnected ? "Connected" : "Disconnected"}</span>
              {onClose && (
                <Button variant="outline" size="sm" onClick={onClose}>
                  Close
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Event Log */}
        <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
          <CardHeader>
            <CardTitle>Live Event Log</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-96">
              <div className="space-y-3">
                {events.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">Waiting for events...</p>
                ) : (
                  events.map((event, index) => (
                    <div key={index} className="flex items-start space-x-3 p-3 rounded-lg bg-muted/50">
                      <div className="flex-shrink-0 mt-0.5">{getEventIcon(event.type)}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium capitalize">{event.type}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(event.timestamp).toLocaleTimeString()}
                          </p>
                        </div>
                        {event.data && typeof event.data === "object" && (
                          <p className="text-xs text-muted-foreground mt-1">{JSON.stringify(event.data, null, 2)}</p>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Screenshots */}
        <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
          <CardHeader>
            <CardTitle>Screenshots</CardTitle>
          </CardHeader>
          <CardContent>
            {screenshots.length === 0 ? (
              <div className="text-center py-8">
                <Camera className="h-12 w-12 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">Screenshots will appear here during enrollment</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {screenshots.map((url, index) => (
                  <div key={index} className="aspect-video rounded-lg overflow-hidden bg-muted">
                    <img
                      src={url || "/placeholder.svg"}
                      alt={`Screenshot ${index + 1}`}
                      className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform"
                      onClick={() => window.open(url, "_blank")}
                    />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
