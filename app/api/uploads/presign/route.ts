import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { generatePresignedUploadUrl, validateFileType, FILE_CONSTRAINTS } from "@/lib/s3"
import { generateSecureToken } from "@/lib/utils"

const PresignRequestSchema = z.object({
  filename: z.string().min(1),
  contentType: z.string().min(1),
  size: z.number().positive(),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { filename, contentType, size } = PresignRequestSchema.parse(body)

    // Determine file type and validate
    let fileType: keyof typeof FILE_CONSTRAINTS
    let constraints: (typeof FILE_CONSTRAINTS)[keyof typeof FILE_CONSTRAINTS]

    if (contentType.startsWith("image/")) {
      fileType = "photo"
      constraints = FILE_CONSTRAINTS.photo
    } else if (contentType.startsWith("video/")) {
      fileType = "introVideo"
      constraints = FILE_CONSTRAINTS.introVideo
    } else if (contentType === "application/pdf") {
      fileType = "resume"
      constraints = FILE_CONSTRAINTS.resume
    } else {
      return NextResponse.json({ error: "Unsupported file type" }, { status: 400 })
    }

    // Validate file type
    if (!validateFileType(contentType, constraints.types)) {
      return NextResponse.json({ error: `Invalid file type for ${fileType}` }, { status: 400 })
    }

    // Validate file size
    if (size > constraints.maxSize) {
      return NextResponse.json({ error: `File size exceeds limit for ${fileType}` }, { status: 400 })
    }

    // Generate unique key
    const timestamp = Date.now()
    const randomToken = generateSecureToken(8)
    const extension = filename.split(".").pop()
    const key = `uploads/${fileType}/${timestamp}-${randomToken}.${extension}`

    // Generate presigned URL
    const presignedData = await generatePresignedUploadUrl(key, contentType, size)

    return NextResponse.json({
      url: presignedData.url,
      key: presignedData.key,
      fields: presignedData.fields,
    })
  } catch (error) {
    console.error("Presign error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid request data", details: error.errors }, { status: 400 })
    }

    return NextResponse.json({ error: "Failed to generate upload URL" }, { status: 500 })
  }
}
