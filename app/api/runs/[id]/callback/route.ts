import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { getEnrollmentsCollection, getApplicantsCollection } from "@/lib/database"
import { broadcastEvent } from "../stream/route"
import { redactPII } from "@/lib/utils"

const CallbackSchema = z.object({
  status: z.enum(["submitted", "confirmed", "failed", "paused"]),
  result: z
    .object({
      confirmationRef: z.string().optional(),
      confirmationUrl: z.string().optional(),
    })
    .optional(),
  error: z
    .object({
      type: z.string(),
      message: z.string(),
      step: z.string().optional(),
    })
    .optional(),
  artifacts: z
    .object({
      screenshots: z.array(z.string()).optional(),
    })
    .optional(),
  workerToken: z.string(),
})

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { id } = params
    const body = await request.json()
    const { status, result, error, artifacts, workerToken } = CallbackSchema.parse(body)

    // Verify worker token
    const expectedToken = process.env.WORKER_AUTH_TOKEN
    if (!expectedToken || workerToken !== expectedToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Update enrollment status
    const enrollmentsCollection = await getEnrollmentsCollection()
    const updateData: any = {
      status,
      updatedAt: new Date(),
    }

    if (result) updateData.result = result
    if (error) updateData.error = error
    if (artifacts) updateData.artifacts = artifacts

    const updateResult = await enrollmentsCollection.updateOne({ id }, { $set: updateData })

    if (updateResult.matchedCount === 0) {
      return NextResponse.json({ error: "Enrollment not found" }, { status: 404 })
    }

    // Get enrollment and applicant data for email
    const enrollment = await enrollmentsCollection.findOne({ id })
    if (!enrollment) {
      return NextResponse.json({ error: "Enrollment not found after update" }, { status: 404 })
    }

    const applicantsCollection = await getApplicantsCollection()
    const applicant = await applicantsCollection.findOne({ uid: enrollment.uid })

    // Broadcast final status update
    broadcastEvent(id, {
      type: "status",
      data: {
        status,
        result,
        error,
        final: true,
      },
    })

    // Email notifications have been disabled per user request
    // if (applicant) {
    //   try {
    //     await sendEnrollmentEmail({
    //       applicant,
    //       enrollment: { ...enrollment, ...updateData },
    //       type: status === "submitted" || status === "confirmed" ? "success" : "failure",
    //     })
    //   } catch (emailError) {
    //     console.error("Failed to send email:", redactPII(emailError))
    //     // Don't fail the callback if email fails
    //   }
    // }

    console.log(
      "Enrollment completed:",
      redactPII({
        id,
        uid: enrollment.uid,
        providerId: enrollment.providerId,
        status,
        hasResult: !!result,
        hasError: !!error,
      }),
    )

    return NextResponse.json({
      success: true,
      status,
      message: "Enrollment status updated successfully",
    })
  } catch (error) {
    console.error("Callback processing error:", redactPII(error))

    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid callback data", details: error.errors }, { status: 400 })
    }

    return NextResponse.json({ error: "Failed to process callback" }, { status: 500 })
  }
}
