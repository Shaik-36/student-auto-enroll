"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { Loader2 } from "lucide-react"

export function SignInForm() {
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()
  const { toast } = useToast()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      // Simple email validation for demo
      const adminEmails = process.env.NEXT_PUBLIC_ADMIN_EMAILS?.split(",") || []

      if (!adminEmails.includes(email)) {
        throw new Error("Access denied. Contact administrator for access.")
      }

      // In a real implementation, this would authenticate with Clerk or another provider
      // For demo purposes, we'll just set a simple session
      document.cookie = `admin-session=${email}; path=/; max-age=86400; secure; samesite=strict`

      toast({
        title: "Sign In Successful",
        description: "Redirecting to admin dashboard...",
      })

      router.push("/admin")
    } catch (error) {
      toast({
        title: "Sign In Failed",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
      <CardHeader>
        <CardTitle>Admin Access</CardTitle>
        <CardDescription>Enter your authorized email address to access the admin dashboard.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email Address</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              required
              className="rounded-lg"
            />
          </div>

          <Button type="submit" disabled={isLoading} className="w-full rounded-lg">
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Signing In...
              </>
            ) : (
              "Sign In"
            )}
          </Button>

          <div className="text-center text-sm text-muted-foreground">
            <p>Demo Mode: Contact administrator for access</p>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
