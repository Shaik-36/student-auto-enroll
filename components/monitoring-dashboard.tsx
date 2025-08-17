"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import { RefreshCw, Activity, AlertTriangle, CheckCircle, Clock } from "lucide-react"

interface HealthStatus {
  status: string
  timestamp: string
  services: {
    database: string
    redis: string
    s3: string
  }
}

interface Metrics {
  totals: {
    applicants: number
    enrollments: number
    queueLength: number
  }
  enrollmentStatus: Record<string, number>
  recent24h: {
    applicants: number
    enrollments: number
  }
}

interface RequestLog {
  timestamp: string
  method: string
  url: string
  status?: number
  duration?: number
  error?: string
}

export function MonitoringDashboard() {
  const [health, setHealth] = useState<HealthStatus | null>(null)
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [logs, setLogs] = useState<RequestLog[]>([])
  const [loading, setLoading] = useState(true)

  const fetchData = async () => {
    try {
      const [healthRes, metricsRes, logsRes] = await Promise.all([
        fetch("/api/health"),
        fetch("/api/metrics"),
        fetch("/api/admin/logs?limit=50"),
      ])

      if (healthRes.ok) {
        setHealth(await healthRes.json())
      }

      if (metricsRes.ok) {
        setMetrics(await metricsRes.json())
      }

      if (logsRes.ok) {
        const logsData = await logsRes.json()
        setLogs(logsData.data || [])
      }
    } catch (error) {
      console.error("Failed to fetch monitoring data:", error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
    const interval = setInterval(fetchData, 30000) // Refresh every 30 seconds
    return () => clearInterval(interval)
  }, [])

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "healthy":
        return (
          <Badge variant="default" className="bg-green-500">
            <CheckCircle className="h-3 w-3 mr-1" />
            Healthy
          </Badge>
        )
      case "degraded":
        return (
          <Badge variant="outline" className="border-yellow-500 text-yellow-600">
            <AlertTriangle className="h-3 w-3 mr-1" />
            Degraded
          </Badge>
        )
      default:
        return (
          <Badge variant="destructive">
            <AlertTriangle className="h-3 w-3 mr-1" />
            Unhealthy
          </Badge>
        )
    }
  }

  const getServiceStatus = (status: string) => {
    const isHealthy = status === "healthy" || status === "configured"
    return (
      <Badge variant={isHealthy ? "default" : "destructive"} className={isHealthy ? "bg-green-500" : ""}>
        {status}
      </Badge>
    )
  }

  if (loading) {
    return (
      <div className="space-y-6">
        {[...Array(3)].map((_, i) => (
          <Card key={i} className="rounded-2xl animate-pulse">
            <CardContent className="p-6">
              <div className="h-32 bg-muted rounded"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">System Monitoring</h2>
          <p className="text-muted-foreground">Real-time system health and performance metrics</p>
        </div>
        <Button onClick={fetchData} variant="outline" size="sm" className="rounded-lg bg-transparent">
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3 rounded-2xl">
          <TabsTrigger value="overview" className="rounded-xl">
            Overview
          </TabsTrigger>
          <TabsTrigger value="health" className="rounded-xl">
            Health
          </TabsTrigger>
          <TabsTrigger value="logs" className="rounded-xl">
            Logs
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* System Metrics */}
          {metrics && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
                <CardContent className="p-6">
                  <div className="flex items-center space-x-2">
                    <Activity className="h-4 w-4 text-blue-500" />
                    <span className="text-sm font-medium text-muted-foreground">Total Applicants</span>
                  </div>
                  <div className="text-2xl font-bold mt-2">{metrics.totals.applicants}</div>
                  <div className="text-xs text-muted-foreground">+{metrics.recent24h.applicants} today</div>
                </CardContent>
              </Card>

              <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
                <CardContent className="p-6">
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span className="text-sm font-medium text-muted-foreground">Enrollments</span>
                  </div>
                  <div className="text-2xl font-bold mt-2">{metrics.totals.enrollments}</div>
                  <div className="text-xs text-muted-foreground">+{metrics.recent24h.enrollments} today</div>
                </CardContent>
              </Card>

              <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
                <CardContent className="p-6">
                  <div className="flex items-center space-x-2">
                    <Clock className="h-4 w-4 text-yellow-500" />
                    <span className="text-sm font-medium text-muted-foreground">Queue Length</span>
                  </div>
                  <div className="text-2xl font-bold mt-2">{metrics.totals.queueLength}</div>
                  <div className="text-xs text-muted-foreground">pending jobs</div>
                </CardContent>
              </Card>

              <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
                <CardContent className="p-6">
                  <div className="flex items-center space-x-2">
                    <Activity className="h-4 w-4 text-purple-500" />
                    <span className="text-sm font-medium text-muted-foreground">Success Rate</span>
                  </div>
                  <div className="text-2xl font-bold mt-2">
                    {Math.round(
                      ((metrics.enrollmentStatus.submitted || 0) / Math.max(metrics.totals.enrollments, 1)) * 100,
                    )}
                    %
                  </div>
                  <div className="text-xs text-muted-foreground">enrollment success</div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Enrollment Status Breakdown */}
          {metrics && (
            <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
              <CardHeader>
                <CardTitle>Enrollment Status</CardTitle>
                <CardDescription>Current status distribution of all enrollments</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-3">
                  {Object.entries(metrics.enrollmentStatus).map(([status, count]) => (
                    <div key={status} className="flex items-center space-x-2">
                      <Badge variant="outline" className="capitalize">
                        {status}
                      </Badge>
                      <span className="text-sm font-medium">{count}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="health" className="space-y-6">
          {health && (
            <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>System Health</CardTitle>
                    <CardDescription>Overall system status and service health</CardDescription>
                  </div>
                  {getStatusBadge(health.status)}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Database</span>
                      {getServiceStatus(health.services.database)}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Redis Queue</span>
                      {getServiceStatus(health.services.redis)}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">S3 Storage</span>
                      {getServiceStatus(health.services.s3)}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-muted-foreground">
                  Last updated: {new Date(health.timestamp).toLocaleString()}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="logs" className="space-y-6">
          <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
            <CardHeader>
              <CardTitle>Recent Request Logs</CardTitle>
              <CardDescription>Latest API requests and responses</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-96">
                <div className="space-y-2">
                  {logs.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">No logs available</p>
                  ) : (
                    logs.map((log, index) => (
                      <div
                        key={index}
                        className={`flex items-center justify-between p-3 rounded-lg text-sm ${
                          log.error || (log.status && log.status >= 400)
                            ? "bg-red-50 dark:bg-red-950/20"
                            : "bg-muted/50"
                        }`}
                      >
                        <div className="flex items-center space-x-3">
                          <Badge
                            variant={
                              log.status && log.status >= 400
                                ? "destructive"
                                : log.status && log.status >= 200 && log.status < 300
                                  ? "default"
                                  : "secondary"
                            }
                            className="text-xs"
                          >
                            {log.method}
                          </Badge>
                          <span className="font-mono text-xs">{log.url}</span>
                          {log.error && <span className="text-red-600 text-xs">ERROR: {log.error}</span>}
                        </div>
                        <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                          {log.status && <span>{log.status}</span>}
                          {log.duration && <span>{log.duration}ms</span>}
                          <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
