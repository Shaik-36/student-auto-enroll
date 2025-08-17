import type { NextRequest } from "next/server"

interface RequestLog {
  timestamp: string
  method: string
  url: string
  userAgent?: string
  ip?: string
  duration?: number
  status?: number
  error?: string
}

class RequestLogger {
  private logs: RequestLog[] = []
  private maxLogs = 1000

  log(request: NextRequest, response?: Response, duration?: number, error?: Error) {
    const log: RequestLog = {
      timestamp: new Date().toISOString(),
      method: request.method,
      url: this.sanitizeUrl(request.url),
      userAgent: request.headers.get("user-agent") || undefined,
      ip: request.ip || request.headers.get("x-forwarded-for") || undefined,
      duration,
      status: response?.status,
      error: error?.message,
    }

    this.logs.push(log)

    // Keep only the most recent logs
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs)
    }

    // Log to console in development
    if (process.env.NODE_ENV === "development") {
      console.log(
        `${log.method} ${log.url} ${log.status || "pending"} ${log.duration ? `${log.duration}ms` : ""} ${
          log.error ? `ERROR: ${log.error}` : ""
        }`,
      )
    }
  }

  private sanitizeUrl(url: string): string {
    // Remove sensitive query parameters and PII from URLs
    const urlObj = new URL(url)
    const sensitiveParams = ["email", "phone", "token", "key", "secret"]

    sensitiveParams.forEach((param) => {
      if (urlObj.searchParams.has(param)) {
        urlObj.searchParams.set(param, "[REDACTED]")
      }
    })

    return urlObj.toString()
  }

  getRecentLogs(limit = 100): RequestLog[] {
    return this.logs.slice(-limit)
  }

  getErrorLogs(limit = 50): RequestLog[] {
    return this.logs.filter((log) => log.error || (log.status && log.status >= 400)).slice(-limit)
  }

  getMetrics() {
    const now = Date.now()
    const oneHourAgo = now - 60 * 60 * 1000
    const recentLogs = this.logs.filter((log) => new Date(log.timestamp).getTime() > oneHourAgo)

    const statusCounts = recentLogs.reduce(
      (acc, log) => {
        if (log.status) {
          const statusGroup = Math.floor(log.status / 100) * 100
          acc[statusGroup] = (acc[statusGroup] || 0) + 1
        }
        return acc
      },
      {} as Record<number, number>,
    )

    const avgDuration =
      recentLogs.filter((log) => log.duration).reduce((sum, log) => sum + (log.duration || 0), 0) /
      recentLogs.filter((log) => log.duration).length

    return {
      totalRequests: recentLogs.length,
      statusCounts,
      averageDuration: Math.round(avgDuration) || 0,
      errorRate: ((statusCounts[400] || 0) + (statusCounts[500] || 0)) / recentLogs.length || 0,
    }
  }
}

export const requestLogger = new RequestLogger()

// Middleware helper for request timing
export function withRequestTiming<T>(handler: (req: NextRequest) => Promise<T>) {
  return async (req: NextRequest): Promise<T> => {
    const start = Date.now()
    let response: T
    let error: Error | undefined

    try {
      response = await handler(req)
      return response
    } catch (err) {
      error = err instanceof Error ? err : new Error("Unknown error")
      throw error
    } finally {
      const duration = Date.now() - start
      requestLogger.log(req, response as any, duration, error)
    }
  }
}
