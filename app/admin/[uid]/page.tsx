import { Suspense } from "react"
import { Navigation } from "@/components/navigation"
import { ApplicantDetail } from "@/components/applicant-detail"
import { Card, CardContent } from "@/components/ui/card"
import { Loader2 } from "lucide-react"

interface ApplicantDetailPageProps {
  params: {
    uid: string
  }
}

export default function ApplicantDetailPage({ params }: ApplicantDetailPageProps) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/20">
      <Navigation />

      <main className="container mx-auto max-w-6xl px-4 py-8">
        <Suspense
          fallback={
            <Card className="rounded-2xl">
              <CardContent className="p-8 text-center">
                <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
                <p className="text-muted-foreground">Loading applicant details...</p>
              </CardContent>
            </Card>
          }
        >
          <ApplicantDetail uid={params.uid} />
        </Suspense>
      </main>
    </div>
  )
}
