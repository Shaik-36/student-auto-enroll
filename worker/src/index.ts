import { config } from "dotenv"
import Redis from "ioredis"
import { runAdapter } from "./runAdapter"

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
  private connectionAttempts = 0
  private maxConnectionAttempts = 5

  constructor() {
    const redisUrl = process.env.REDIS_URL

    if (!redisUrl) {
      console.error("REDIS_URL environment variable is not set!")
      process.exit(1)
    }

    console.log("Connecting to Redis...")

    this.redis = new Redis(redisUrl, {
      maxRetriesPerRequest: null,
      connectTimeout: 30000,
      commandTimeout: 30000,
      retryDelayOnFailover: 100,
    })

    this.redis.on("connect", () => {
      console.log("Connected to Redis")
      this.connectionAttempts = 0
    })

    this.redis.on("error", (error) => {
      console.error("Redis error:", error.message)
      this.connectionAttempts++

      if (this.connectionAttempts >= this.maxConnectionAttempts) {
        console.error("Max connection attempts reached. Shutting down.")
        process.exit(1)
      }
    })

    this.redis.on("close", () => {
      console.log("Redis connection closed")
    })

    // Graceful shutdown
    process.on("SIGINT", () => this.shutdown())
    process.on("SIGTERM", () => this.shutdown())
  }

  async start() {
    console.log("Starting FreeCourses Worker Service")

    try {
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error("Connection timeout"))
        }, 30000)

        this.redis.once("ready", () => {
          clearTimeout(timeout)
          resolve(true)
        })

        this.redis.once("error", (error) => {
          clearTimeout(timeout)
          reject(error)
        })
      })

      console.log("Successfully connected to Redis")
      this.isRunning = true
      console.log("Worker service started successfully")
      await this.processJobs()
    } catch (error) {
      console.error("Failed to start worker service:", error)
      process.exit(1)
    }
  }

  private async processJobs() {
    while (this.isRunning) {
      try {
        const result = await this.redis.rpop("enrollment_queue")

        if (result) {
          const job: EnrollmentJob = JSON.parse(result)
          console.log("Processing job:", job.id)
          await this.processEnrollment(job)
        } else {
          // No jobs available, wait before checking again
          await new Promise((resolve) => setTimeout(resolve, 5000))
        }
      } catch (error) {
        console.error("Error processing jobs:", error)
        await new Promise((resolve) => setTimeout(resolve, 5000))
      }
    }
  }

  private async processEnrollment(job: EnrollmentJob) {
    try {
      // Update status to running
      await this.sendCallback(job.id, { status: "running" })

      // Run the enrollment automation
      const result = await runAdapter(job)

      // Send final callback
      await this.sendCallback(job.id, {
        status: result.success ? "submitted" : "failed",
        result: result.result,
        error: result.error,
        artifacts: result.artifacts,
      })

      console.log("Job completed:", job.id, "Success:", result.success)
    } catch (error) {
      console.error("Job processing error:", error)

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
        console.error(`Callback failed: HTTP ${response.status}`)
      } else {
        console.log("Callback sent successfully:", enrollmentId, data.status)
      }
    } catch (error) {
      console.error("Failed to send callback:", error)
    }
  }

  private async shutdown() {
    console.log("Shutting down worker service...")
    this.isRunning = false

    try {
      this.redis.disconnect()
    } catch (error) {
      console.error("Error during Redis shutdown:", error)
    }

    console.log("Worker service shut down complete")
    process.exit(0)
  }
}

// Start the worker service
const worker = new WorkerService()
worker.start().catch((error) => {
  console.error("Failed to start worker:", error)
  process.exit(1)
})
