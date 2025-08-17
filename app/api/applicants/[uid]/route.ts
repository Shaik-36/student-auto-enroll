import { type NextRequest, NextResponse } from "next/server"
import { getApplicantsCollection } from "@/lib/database"
import { generatePresignedDownloadUrl } from "@/lib/s3"

export async function GET(request: NextRequest, { params }: { params: { uid: string } }) {
  try {
    const { uid } = params

    const collection = await getApplicantsCollection()
    const applicant = await collection.findOne({ uid })

    if (!applicant) {
      return NextResponse.json({ success: false, error: "Applicant not found" }, { status: 404 })
    }

    // Generate signed URLs for uploaded files
    const signedUrls: any = {}

    if (applicant.uploads?.photoKey) {
      try {
        signedUrls.photoUrl = await generatePresignedDownloadUrl(applicant.uploads.photoKey, 300) // 5 minutes
      } catch (error) {
        console.error("Failed to generate photo URL:", error)
      }
    }

    if (applicant.uploads?.introVideoKey) {
      try {
        signedUrls.introVideoUrl = await generatePresignedDownloadUrl(applicant.uploads.introVideoKey, 300)
      } catch (error) {
        console.error("Failed to generate video URL:", error)
      }
    }

    if (applicant.uploads?.resumeKey) {
      try {
        signedUrls.resumeUrl = await generatePresignedDownloadUrl(applicant.uploads.resumeKey, 300)
      } catch (error) {
        console.error("Failed to generate resume URL:", error)
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        ...applicant,
        signedUrls,
      },
    })
  } catch (error) {
    console.error("Get applicant error:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch applicant" }, { status: 500 })
  }
}
