import { Suspense } from "react"
import { Navigation } from "@/components/navigation"
import { AdminDashboard } from "@/components/admin-dashboard"
import { Card, CardContent } from "@/components/ui/card"
import { Loader2 } from "lucide-react"

export default function AdminPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/20">
      <Navigation />

      <main className="container mx-auto max-w-6xl px-4 py-8">
        <div className="space-y-6">
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
            <p className="text-muted-foreground">Manage applicant enrollments and track progress</p>
          </div>

          <Suspense
            fallback={
              <Card className="rounded-2xl">
                <CardContent className="p-8 text-center">
                  <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
                  <p className="text-muted-foreground">Loading dashboard...</p>
                </CardContent>
              </Card>
            }
          >
            <AdminDashboard />
          </Suspense>
        </div>
      </main>
    </div>
  )
}
