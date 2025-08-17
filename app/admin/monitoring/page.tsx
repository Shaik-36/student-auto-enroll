import { Navigation } from "@/components/navigation"
import { MonitoringDashboard } from "@/components/monitoring-dashboard"

export default function MonitoringPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/20">
      <Navigation />

      <main className="container mx-auto max-w-6xl px-4 py-8">
        <MonitoringDashboard />
      </main>
    </div>
  )
}
