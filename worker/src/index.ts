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
  private reconnectAttempts = 0
  private maxReconnectAttempts = 10
  private reconnectBackoff = 1000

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
      maxRetriesPerRequest: null, // Allow unlimited retries for stability
      lazyConnect: true, // Connect manually for better error handling
      enableReadyCheck: true,
      connectTimeout: 30000, // Increased timeout
      commandTimeout: 10000,
      keepAlive: 30000,
      family: 4,
      retryDelayOnFailover: 100,
      maxRetriesPerRequest: null,
      reconnectOnError: (err) => {
        const targetError =
          err.message.includes("READONLY") || err.message.includes("ECONNRESET") || err.message.includes("ETIMEDOUT")
        if (targetError) {
          logger.warn("Redis reconnecting due to error:", err.message)
        }
        return targetError
      },
      retryDelayOnClusterDown: 300,
      retryDelayOnFailover: 100,
    })

    this.redis.on("connect", () => {
      logger.info("Connected to Redis")
      this.reconnectAttempts = 0 // Reset on successful connection
    })

    this.redis.on("ready", () => {
      logger.info("Redis connection is ready")
      this.reconnectAttempts = 0
    })

    this.redis.on("error", (error) => {
      logger.error("Redis error:", error.message)
      // Don't exit on Redis errors, let it reconnect
    })

    this.redis.on("close", () => {
      logger.warn("Redis connection closed")
      if (this.isRunning && this.reconnectAttempts < this.maxReconnectAttempts) {
        this.reconnectAttempts++
        const delay = this.reconnectBackoff * Math.pow(2, this.reconnectAttempts - 1)
        logger.info(`Attempting reconnection ${this.reconnectAttempts}/${this.maxReconnectAttempts} in ${delay}ms...`)
        setTimeout(() => {
          if (this.isRunning) {
            this.redis.connect().catch((err) => {
              logger.error("Reconnection failed:", err.message)
            })
          }
        }, delay)
      } else if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        logger.error("Max reconnection attempts reached. Shutting down.")
        this.shutdown()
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
      await this.redis.connect()
      await this.redis.ping()
      logger.info("Successfully connected to Redis")

      this.isRunning = true
      logger.info("Worker service started successfully")
      await this.processJobs()
    } catch (error) {
      logger.error("Failed to start worker service:", error)
      logger.error("Environment check - REDIS_URL exists:", !!process.env.REDIS_URL)
      logger.error("Environment check - API_BASE:", process.env.API_BASE)
      logger.error("Environment check - WORKER_AUTH_TOKEN exists:", !!process.env.WORKER_AUTH_TOKEN)

      if (this.reconnectAttempts < this.maxReconnectAttempts) {
        logger.info("Retrying connection in 5 seconds...")
        setTimeout(() => this.start(), 5000)
      } else {
        process.exit(1)
      }
    }
  }

  private async processJobs() {
    while (this.isRunning) {
      try {
        if (this.redis.status !== "ready") {
          logger.warn(`Redis not ready (status: ${this.redis.status}), waiting...`)
          await new Promise((resolve) => setTimeout(resolve, 2000))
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
          await new Promise((resolve) => setTimeout(resolve, 3000))
        }
      } catch (error) {
        logger.error("Error processing jobs:", redactPII(error))

        if (error instanceof Error) {
          if (
            error.message.includes("Connection is closed") ||
            error.message.includes("ECONNRESET") ||
            error.message.includes("ETIMEDOUT")
          ) {
            logger.warn("Redis connection issue, waiting for reconnection...")
            await new Promise((resolve) => setTimeout(resolve, 5000))
          } else {
            logger.error("Unexpected error, backing off...")
            await new Promise((resolve) => setTimeout(resolve, 3000))
          }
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
