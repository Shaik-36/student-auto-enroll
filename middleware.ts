import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis"

// Initialize rate limiter
const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(10, "1 m"), // 10 requests per minute
  analytics: true,
})

// Admin email allowlist (fallback if Clerk is not configured)
const ADMIN_EMAILS = process.env.ADMIN_EMAILS?.split(",").map((e) => e.trim()) || []

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Apply security headers to all requests
  const response = NextResponse.next()

  response.headers.set("X-Frame-Options", "DENY")
  response.headers.set("X-Content-Type-Options", "nosniff")
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
  response.headers.set("X-XSS-Protection", "1; mode=block")
  response.headers.set(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https:; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self';",
  )
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")

  // CORS for same-origin
  response.headers.set("Access-Control-Allow-Origin", request.headers.get("origin") || "*")
  response.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
  response.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization")

  // Handle preflight requests
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: response.headers })
  }

  // Rate limiting for public API endpoints
  if (pathname.startsWith("/api/") && !pathname.startsWith("/api/admin")) {
    const ip = request.ip ?? "127.0.0.1"
    const { success, limit, reset, remaining } = await ratelimit.limit(ip)

    if (!success) {
      return new NextResponse("Rate limit exceeded", {
        status: 429,
        headers: {
          "X-RateLimit-Limit": limit.toString(),
          "X-RateLimit-Remaining": remaining.toString(),
          "X-RateLimit-Reset": new Date(reset).toISOString(),
        },
      })
    }

    // Add rate limit headers to successful requests
    response.headers.set("X-RateLimit-Limit", limit.toString())
    response.headers.set("X-RateLimit-Remaining", remaining.toString())
    response.headers.set("X-RateLimit-Reset", new Date(reset).toISOString())
  }

  // Admin route protection
  if (pathname.startsWith("/admin")) {
    // Check if Clerk is configured
    const hasClerk = process.env.CLERK_SECRET_KEY && process.env.CLERK_PUBLISHABLE_KEY

    if (!hasClerk) {
      const adminSession = request.cookies.get("admin-session")?.value

      console.log("[v0] Admin route access attempt:", pathname)
      console.log("[v0] Admin session cookie:", adminSession)
      console.log("[v0] Admin emails allowlist:", ADMIN_EMAILS)

      if (!adminSession || !ADMIN_EMAILS.includes(adminSession)) {
        console.log("[v0] Redirecting to signin - no valid session")
        return NextResponse.redirect(new URL("/auth/signin", request.url))
      }

      console.log("[v0] Admin access granted for:", adminSession)
    }
    // If Clerk is configured, it will handle auth automatically
  }

  // Worker API authentication
  if (pathname.startsWith("/api/runs/") || pathname.includes("/callback")) {
    const authHeader = request.headers.get("authorization")
    const expectedToken = process.env.WORKER_AUTH_TOKEN

    if (!expectedToken || !authHeader || !authHeader.startsWith("Bearer ")) {
      return new NextResponse("Unauthorized", { status: 401 })
    }

    const token = authHeader.split(" ")[1]
    if (token !== expectedToken) {
      return new NextResponse("Unauthorized", { status: 401 })
    }
  }

  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    "/((?!_next/static|_next/image|favicon.ico|public/).*)",
  ],
}
