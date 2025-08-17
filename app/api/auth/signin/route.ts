import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json()

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 })
    }

    // Get admin emails from environment
    const adminEmails = process.env.ADMIN_EMAILS?.split(",").map((e) => e.trim()) || []

    console.log("[v0] Admin emails from env:", adminEmails)
    console.log("[v0] Attempting signin with email:", email)

    if (!adminEmails.includes(email)) {
      console.log("[v0] Email not in allowlist")
      return NextResponse.json({ error: "Access denied. Contact administrator for access." }, { status: 403 })
    }

    // Create response with success
    const response = NextResponse.json({ success: true, email })

    // Set secure cookie
    response.cookies.set("admin-session", email, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 86400, // 24 hours
      path: "/",
    })

    console.log("[v0] Signin successful for:", email)
    return response
  } catch (error) {
    console.error("[v0] Signin error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
