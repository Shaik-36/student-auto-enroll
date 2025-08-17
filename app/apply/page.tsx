import { Navigation } from "@/components/navigation"
import { ApplicantForm } from "@/components/applicant-form"

export default function ApplyPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/20">
      <Navigation />

      <main className="container mx-auto max-w-4xl px-4 py-8">
        <div className="text-center space-y-4 mb-8">
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Apply for Free Courses</h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Complete this application to enroll in government-funded courses at top UK colleges and universities.
          </p>
        </div>

        <ApplicantForm />
      </main>
    </div>
  )
}
