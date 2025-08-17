import { type NextRequest, NextResponse } from "next/server"
import { ApplicantSchema } from "@/lib/types"
import { generateUID, redactPII } from "@/lib/utils"
import { getApplicantsCollection } from "@/lib/database"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Generate UID from email
    const uid = generateUID(body.email)

    // Validate and parse applicant data
    const applicantData = ApplicantSchema.parse({
      ...body,
      uid,
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    // Get database collection
    const collection = await getApplicantsCollection()

    // Upsert applicant (update if exists, insert if new)
    const result = await collection.replaceOne({ uid }, applicantData, { upsert: true })

    console.log(
      "Applicant saved:",
      redactPII({ uid, email: body.email, action: result.upsertedId ? "created" : "updated" }),
    )

    return NextResponse.json({
      success: true,
      data: { uid },
      message: result.upsertedId ? "Application submitted successfully" : "Application updated successfully",
    })
  } catch (error) {
    console.error("Applicant submission error:", redactPII(error))

    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { success: false, error: "Invalid application data", details: error.message },
        { status: 400 },
      )
    }

    return NextResponse.json({ success: false, error: "Failed to submit application" }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const page = Number.parseInt(searchParams.get("page") || "1")
    const limit = Number.parseInt(searchParams.get("limit") || "20")
    const search = searchParams.get("search") || ""
    const sortBy = searchParams.get("sortBy") || "createdAt"
    const sortOrder = searchParams.get("sortOrder") === "asc" ? 1 : -1

    const collection = await getApplicantsCollection()

    // Build search query
    const query: any = {}
    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: "i" } },
        { lastName: { $regex: search, $options: "i" } },
        { postcode: { $regex: search, $options: "i" } },
        { courseInterest: { $regex: search, $options: "i" } },
      ]
    }

    // Get total count
    const total = await collection.countDocuments(query)

    // Get paginated results
    const applicants = await collection
      .find(query)
      .sort({ [sortBy]: sortOrder })
      .skip((page - 1) * limit)
      .limit(limit)
      .project({
        uid: 1,
        firstName: 1,
        lastName: 1,
        postcode: 1,
        courseInterest: 1,
        createdAt: 1,
      })
      .toArray()

    return NextResponse.json({
      success: true,
      data: {
        applicants,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    })
  } catch (error) {
    console.error("Get applicants error:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch applicants" }, { status: 500 })
  }
}
