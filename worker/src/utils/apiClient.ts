import { logger } from "./logger"
import { redactPII } from "./security"

export async function fetchApplicantData(uid: string) {
  try {
    // In production, this would use a secure token to fetch PII
    const response = await fetch(`${process.env.API_BASE}/api/applicants/${uid}`, {
      headers: {
        Authorization: `Bearer ${process.env.WORKER_AUTH_TOKEN}`,
      },
    })

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    const result = (await response.json()) as { success: boolean; data?: any; error?: string }

    if (!result.success) {
      throw new Error(result.error || "Failed to fetch applicant data")
    }

    logger.info("Fetched applicant data:", redactPII({ uid, hasData: !!result.data }))
    return result.data
  } catch (error) {
    logger.error("Failed to fetch applicant data:", redactPII({ uid, error }))
    return null
  }
}
