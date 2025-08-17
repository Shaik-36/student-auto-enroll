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
      maxRetriesPerRequest: 3,
      lazyConnect: true,
      retryDelayOnFailover: 100,
      enableReadyCheck: false,
      maxRetriesPerRequest: null,
    })

    this.redis.on("connect", () => {
      logger.info("Connected to Redis successfully")
    })

    this.redis.on("error", (error) => {
      logger.error("Redis connection error:", error)
    })

    this.redis.on("ready", () => {
      logger.info("Redis connection is ready")
    })

    this.redis.on("close", () => {
      logger.warn("Redis connection closed")
    })

    // Graceful shutdown
    process.on("SIGINT", () => this.shutdown())
    process.on("SIGTERM", () => this.shutdown())
  }

  async start() {
    logger.info("Starting FreeCourses Worker Service")

    try {
      await Promise.race([
        this.redis.connect(),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Redis connection timeout after 10 seconds")), 10000),
        ),
      ])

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
        // Pop job from queue (blocking operation with 5 second timeout)
        const result = await this.redis.brpop("enrollment_queue", 5)

        if (result && result[1]) {
          const job: EnrollmentJob = JSON.parse(result[1])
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
        }
      } catch (error) {
        logger.error("Error processing jobs:", redactPII(error))

        // Wait before retrying to avoid tight error loops
        await new Promise((resolve) => setTimeout(resolve, 5000))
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
      await this.redis.quit()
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
