import { NextResponse } from "next/server"
import { getApplicantsCollection, getEnrollmentsCollection } from "@/lib/database"
import { getQueueLength } from "@/lib/redis"

export async function GET() {
  try {
    const [applicantsCollection, enrollmentsCollection] = await Promise.all([
      getApplicantsCollection(),
      getEnrollmentsCollection(),
    ])

    // Get basic metrics
    const [totalApplicants, totalEnrollments, queueLength] = await Promise.all([
      applicantsCollection.countDocuments(),
      enrollmentsCollection.countDocuments(),
      getQueueLength(),
    ])

    // Get enrollment status breakdown
    const enrollmentStats = await enrollmentsCollection
      .aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ])
      .toArray()

    // Get recent activity (last 24 hours)
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const [recentApplicants, recentEnrollments] = await Promise.all([
      applicantsCollection.countDocuments({ createdAt: { $gte: yesterday } }),
      enrollmentsCollection.countDocuments({ createdAt: { $gte: yesterday } }),
    ])

    const metrics = {
      timestamp: new Date().toISOString(),
      totals: {
        applicants: totalApplicants,
        enrollments: totalEnrollments,
        queueLength,
      },
      enrollmentStatus: enrollmentStats.reduce(
        (acc, stat) => {
          acc[stat._id] = stat.count
          return acc
        },
        {} as Record<string, number>,
      ),
      recent24h: {
        applicants: recentApplicants,
        enrollments: recentEnrollments,
      },
    }

    return NextResponse.json(metrics)
  } catch (error) {
    console.error("Metrics error:", error)
    return NextResponse.json({ error: "Failed to fetch metrics" }, { status: 500 })
  }
}
