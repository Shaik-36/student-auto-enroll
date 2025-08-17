import { logger } from "./logger"

export async function uploadScreenshot(screenshot: Buffer, jobId: string, stepIndex: number): Promise<string | null> {
  try {
    // Get presigned URL for screenshot upload
    const response = await fetch(`${process.env.API_BASE}/api/uploads/presign`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.WORKER_AUTH_TOKEN}`,
      },
      body: JSON.stringify({
        filename: `screenshot-${jobId}-${stepIndex}.png`,
        contentType: "image/png",
        size: screenshot.length,
      }),
    })

    if (!response.ok) {
      throw new Error(`Failed to get presigned URL: ${response.status}`)
    }

    const presignResponse = (await response.json()) as { url: string; key: string }
    const { url, key } = presignResponse

    // Upload screenshot to S3
    const uploadResponse = await fetch(url, {
      method: "PUT",
      body: screenshot,
      headers: {
        "Content-Type": "image/png",
      },
    })

    if (!uploadResponse.ok) {
      throw new Error(`Failed to upload screenshot: ${uploadResponse.status}`)
    }

    // Return the S3 key for later signed URL generation
    return key
  } catch (error) {
    logger.error("Failed to upload screenshot:", error)
    return null
  }
}
