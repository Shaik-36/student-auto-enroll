import { NextResponse } from "next/server"
import { connectToDatabase } from "@/lib/database"
import { Redis } from "@upstash/redis"

export async function GET() {
  const health = {
    status: "healthy",
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || "1.0.0",
    environment: process.env.NODE_ENV || "development",
    services: {
      database: "unknown",
      redis: "unknown",
      s3: "unknown",
    },
  }

  try {
    // Check database connection
    await connectToDatabase()
    health.services.database = "healthy"
  } catch (error) {
    health.services.database = "unhealthy"
    health.status = "degraded"
  }

  try {
    // Check Redis connection
    const redis = Redis.fromEnv()
    await redis.ping()
    health.services.redis = "healthy"
  } catch (error) {
    health.services.redis = "unhealthy"
    health.status = "degraded"
  }

  try {
    // Check S3 connectivity (basic check)
    if (process.env.AWS_ACCESS_KEY_ID && process.env.S3_BUCKET) {
      health.services.s3 = "configured"
    } else {
      health.services.s3 = "not_configured"
    }
  } catch (error) {
    health.services.s3 = "unhealthy"
  }

  const statusCode = health.status === "healthy" ? 200 : 503

  return NextResponse.json(health, { status: statusCode })
}
