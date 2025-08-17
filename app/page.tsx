import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Navigation } from "@/components/navigation"

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/20">
      <Navigation />

      <main className="container mx-auto max-w-6xl px-4 py-16">
        <div className="text-center space-y-8 mb-16">
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight">
            Free Courses for
            <span className="text-primary"> Everyone</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Government-funded education opportunities at top UK colleges and universities. Start your learning journey
            today with our streamlined enrollment process.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button asChild size="lg" className="text-lg px-8">
              <Link href="/apply">Apply Now</Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="text-lg px-8 bg-transparent">
              <Link href="/about">Learn More</Link>
            </Button>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-8 mb-16">
          <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
            <CardHeader>
              <CardTitle className="text-xl">Quick Application</CardTitle>
              <CardDescription>Simple online form that takes just minutes to complete</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Our streamlined process makes it easy to apply to multiple colleges with a single application.
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
            <CardHeader>
              <CardTitle className="text-xl">Top UK Colleges</CardTitle>
              <CardDescription>Access to leading educational institutions across the UK</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Partner colleges include City of Wolverhampton, West Thames, and Truro & Penwith College.
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
            <CardHeader>
              <CardTitle className="text-xl">Government Funded</CardTitle>
              <CardDescription>Free courses supported by UK government funding</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                No upfront costs - these courses are fully funded to help you develop new skills and advance your
                career.
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}
