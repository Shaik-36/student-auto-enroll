import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { getApplicantsCollection, getEnrollmentsCollection } from "@/lib/database"
import { getProvider, validateRequirements } from "@/lib/providers"
import { enqueueJob } from "@/lib/redis"
import { generateSecureToken, generateIdempotentHash, redactPII } from "@/lib/utils"
import type { EnrollmentResponse } from "@/lib/types"

const EnrollRequestSchema = z.object({
  uid: z.string().min(1),
  providerId: z.string().min(1),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { uid, providerId } = EnrollRequestSchema.parse(body)

    // Get applicant data
    const applicantsCollection = await getApplicantsCollection()
    const applicant = await applicantsCollection.findOne({ uid })

    if (!applicant) {
      return NextResponse.json({ error: "Applicant not found" }, { status: 404 })
    }

    // Get provider requirements
    const provider = getProvider(providerId)
    if (!provider) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 })
    }

    // Check for existing enrollment (idempotent)
    const enrollmentsCollection = await getEnrollmentsCollection()
    const idempotentKey = generateIdempotentHash(uid, providerId)

    const existingEnrollment = await enrollmentsCollection.findOne({
      uid,
      providerId,
      status: { $in: ["queued", "running", "submitted", "confirmed"] },
    })

    if (existingEnrollment) {
      return NextResponse.json({
        id: existingEnrollment.id,
        status: existingEnrollment.status === "queued" ? "queued" : "already_enrolled",
        message: "Enrollment already exists for this provider",
      })
    }

    // Validate requirements
    const missing = validateRequirements(applicant, provider)

    const enrollmentId = generateSecureToken(16)
    const now = new Date()

    if (missing.length > 0) {
      // Create enrollment with needs_more_info status
      const enrollment = {
        id: enrollmentId,
        uid,
        providerId,
        status: "needs_more_info" as const,
        error: {
          type: "missing_requirements",
          message: `Missing required information: ${missing.join(", ")}`,
          step: "validation",
        },
        createdAt: now,
        updatedAt: now,
      }

      await enrollmentsCollection.insertOne(enrollment)

      console.log(
        "Enrollment created with missing info:",
        redactPII({
          id: enrollmentId,
          uid,
          providerId,
          missing,
        }),
      )

      const response: EnrollmentResponse = {
        id: enrollmentId,
        status: "needs_more_info",
        missing,
      }

      return NextResponse.json(response)
    }

    // Create enrollment with queued status
    const enrollment = {
      id: enrollmentId,
      uid,
      providerId,
      status: "queued" as const,
      createdAt: now,
      updatedAt: now,
    }

    await enrollmentsCollection.insertOne(enrollment)

    // Enqueue job for worker
    await enqueueJob({
      id: enrollmentId,
      uid,
      providerId,
      createdAt: now.toISOString(),
    })

    console.log(
      "Enrollment queued:",
      redactPII({
        id: enrollmentId,
        uid,
        providerId,
      }),
    )

    const response: EnrollmentResponse = {
      id: enrollmentId,
      status: "queued",
    }

    return NextResponse.json(response)
  } catch (error) {
    console.error("Enrollment error:", redactPII(error))

    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid request data", details: error.errors }, { status: 400 })
    }

    return NextResponse.json({ error: "Failed to start enrollment" }, { status: 500 })
  }
}
