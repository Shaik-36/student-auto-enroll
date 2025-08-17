import { config } from "dotenv"
import Redis from "ioredis"
import { logger } from "./utils/logger"
import { runAdapter } from "./runAdapter"
import { redactPII } from "./utils/security"

// Load environment variables
config()

interface EnrollmentJob {
  id: string
  uid: string
  providerId: string
  createdAt: string
}

class WorkerService {
  private redis: Redis
  private isRunning = false
  private currentJob: EnrollmentJob | null = null

  constructor() {
    const redisUrl = process.env.REDIS_URL

    if (!redisUrl) {
      logger.error("REDIS_URL environment variable is not set!")
      logger.error(
        "Available environment variables:",
        Object.keys(process.env).filter((key) => key.includes("REDIS")),
      )
      process.exit(1)
    }

    logger.info("Connecting to Redis with URL:", redisUrl.replace(/\/\/.*@/, "//***:***@"))

    this.redis = new Redis(redisUrl, {
      maxRetriesPerRequest: 3, // Use finite retries instead of null for stability
      lazyConnect: false,
      enableReadyCheck: true,
      connectTimeout: 10000,
      commandTimeout: 5000, // Shorter timeout to prevent hanging
      keepAlive: 30000,
      family: 4,
      // Reconnection settings
      reconnectOnError: (err) => {
        logger.warn("Redis reconnecting due to error:", err.message)
        return err.message.includes("READONLY") || err.message.includes("ECONNRESET")
      },
    })

    this.redis.on("connect", () => {
      logger.info("Connected to Redis")
    })

    this.redis.on("ready", () => {
      logger.info("Redis connection is ready")
    })

    this.redis.on("error", (error) => {
      logger.error("Redis error:", error.message)
      // Don't exit on Redis errors, let it reconnect
    })

    this.redis.on("close", () => {
      logger.warn("Redis connection closed")
      if (this.isRunning) {
        logger.info("Attempting to reconnect to Redis...")
      }
    })

    this.redis.on("reconnecting", () => {
      logger.info("Reconnecting to Redis...")
    })

    // Graceful shutdown
    process.on("SIGINT", () => this.shutdown())
    process.on("SIGTERM", () => this.shutdown())
  }

  async start() {
    logger.info("Starting FreeCourses Worker Service")

    try {
      await this.redis.ping()
      logger.info("Connected to Redis")

      this.isRunning = true
      logger.info("Worker service started successfully")
      await this.processJobs()
    } catch (error) {
      logger.error("Failed to start worker service:", error)
      logger.error("Environment check - REDIS_URL exists:", !!process.env.REDIS_URL)
      logger.error("Environment check - API_BASE:", process.env.API_BASE)
      logger.error("Environment check - WORKER_AUTH_TOKEN exists:", !!process.env.WORKER_AUTH_TOKEN)
      process.exit(1)
    }
  }

  private async processJobs() {
    while (this.isRunning) {
      try {
        if (this.redis.status !== "ready") {
          logger.warn("Redis not ready, waiting...")
          await new Promise((resolve) => setTimeout(resolve, 1000))
          continue
        }

        const result = await this.redis.rpop("enrollment_queue")

        if (result) {
          const job: EnrollmentJob = JSON.parse(result)
          this.currentJob = job

          logger.info(
            "Processing job:",
            redactPII({
              id: job.id,
              uid: job.uid,
              providerId: job.providerId,
            }),
          )

          await this.processEnrollment(job)
          this.currentJob = null
        } else {
          // No jobs available, wait before checking again
          await new Promise((resolve) => setTimeout(resolve, 2000))
        }
      } catch (error) {
        logger.error("Error processing jobs:", redactPII(error))

        if (error instanceof Error && error.message.includes("Connection is closed")) {
          logger.warn("Redis connection lost, waiting for reconnection...")
          await new Promise((resolve) => setTimeout(resolve, 5000))
        } else {
          await new Promise((resolve) => setTimeout(resolve, 2000))
        }
      }
    }
  }

  private async processEnrollment(job: EnrollmentJob) {
    try {
      // Update status to running
      await this.updateEnrollmentStatus(job.id, "running")

      // Run the enrollment automation
      const result = await runAdapter(job)

      // Send final callback
      await this.sendCallback(job.id, {
        status: result.success ? "submitted" : "failed",
        result: result.result,
        error: result.error,
        artifacts: result.artifacts,
      })

      logger.info(
        "Job completed:",
        redactPII({
          id: job.id,
          success: result.success,
          hasResult: !!result.result,
          hasError: !!result.error,
        }),
      )
    } catch (error) {
      logger.error(
        "Job processing error:",
        redactPII({
          jobId: job.id,
          error: error instanceof Error ? error.message : "Unknown error",
        }),
      )

      // Send failure callback
      await this.sendCallback(job.id, {
        status: "failed",
        error: {
          type: "processing_error",
          message: error instanceof Error ? error.message : "Unknown processing error",
          step: "job_processing",
        },
      })
    }
  }

  private async updateEnrollmentStatus(enrollmentId: string, status: string) {
    try {
      await this.sendEvents(enrollmentId, [
        {
          type: "status",
          data: { status },
          timestamp: new Date().toISOString(),
        },
      ])
    } catch (error) {
      logger.error("Failed to update enrollment status:", redactPII(error))
    }
  }

  private async sendEvents(enrollmentId: string, events: any[]) {
    try {
      const response = await fetch(`${process.env.API_BASE}/api/runs/${enrollmentId}/events`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.WORKER_AUTH_TOKEN}`,
        },
        body: JSON.stringify({
          events,
          workerToken: process.env.WORKER_AUTH_TOKEN,
        }),
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }
    } catch (error) {
      logger.error("Failed to send events:", redactPII(error))
    }
  }

  private async sendCallback(enrollmentId: string, data: any) {
    try {
      const response = await fetch(`${process.env.API_BASE}/api/runs/${enrollmentId}/callback`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.WORKER_AUTH_TOKEN}`,
        },
        body: JSON.stringify({
          ...data,
          workerToken: process.env.WORKER_AUTH_TOKEN,
        }),
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      logger.info("Callback sent successfully:", { enrollmentId, status: data.status })
    } catch (error) {
      logger.error("Failed to send callback:", redactPII(error))
    }
  }

  private async shutdown() {
    logger.info("Shutting down worker service...")
    this.isRunning = false

    if (this.currentJob) {
      logger.info("Waiting for current job to complete...")
      // Give current job up to 30 seconds to complete
      let attempts = 0
      while (this.currentJob && attempts < 30) {
        await new Promise((resolve) => setTimeout(resolve, 1000))
        attempts++
      }
    }

    try {
      if (this.redis.status === "ready") {
        await this.redis.quit()
      } else {
        this.redis.disconnect()
      }
    } catch (error) {
      logger.error("Error during Redis shutdown:", error)
    }

    logger.info("Worker service shut down complete")
    process.exit(0)
  }
}

// Start the worker service
const worker = new WorkerService()
worker.start().catch((error) => {
  logger.error("Failed to start worker:", error)
  process.exit(1)
})
