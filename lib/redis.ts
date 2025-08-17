import { Redis } from "@upstash/redis"

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
})

export interface EnrollmentJob {
  id: string
  uid: string
  providerId: string
  createdAt: string
}

export async function enqueueJob(job: EnrollmentJob): Promise<void> {
  await redis.lpush("enrollment_queue", JSON.stringify(job))
}

export async function dequeueJob(): Promise<EnrollmentJob | null> {
  const result = await redis.brpop("enrollment_queue", 1)
  if (result && result[1]) {
    return JSON.parse(result[1] as string)
  }
  return null
}

export async function getQueueLength(): Promise<number> {
  return await redis.llen("enrollment_queue")
}
