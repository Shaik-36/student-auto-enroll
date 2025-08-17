"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useToast } from "@/hooks/use-toast"
import { ExternalLink, Loader2, Clock, Play } from "lucide-react"
import { providers } from "@/lib/providers"
import { EnrollmentTracking } from "@/components/enrollment-tracking"
import type { Applicant } from "@/lib/types"

interface EnrollmentSectionProps {
  applicant: Applicant
}

export function EnrollmentSection({ applicant }: EnrollmentSectionProps) {
  const [enrolling, setEnrolling] = useState<string | null>(null)
  const [trackingEnrollment, setTrackingEnrollment] = useState<string | null>(null)
  const { toast } = useToast()

  const handleEnroll = async (providerId: string) => {
    setEnrolling(providerId)

    try {
      const response = await fetch("/api/enroll", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          uid: applicant.uid,
          providerId,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || "Failed to start enrollment")
      }

      if (result.status === "needs_more_info") {
        toast({
          title: "Missing Information",
          description: `Missing required fields: ${result.missing?.join(", ")}`,
          variant: "destructive",
        })
      } else if (result.status === "queued") {
        toast({
          title: "Enrollment Started",
          description: `Enrollment has been queued for processing.`,
        })

        // Open tracking dialog
        setTrackingEnrollment(result.id)
      }
    } catch (error) {
      console.error("Enrollment error:", error)
      toast({
        title: "Enrollment Failed",
        description: error instanceof Error ? error.message : "Please try again later.",
        variant: "destructive",
      })
    } finally {
      setEnrolling(null)
    }
  }

  return (
    <>
      <div className="space-y-6">
        <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
          <CardHeader>
            <CardTitle>Enrollment Options</CardTitle>
            <CardDescription>
              Select a college to begin the automated enrollment process for this applicant.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4">
              {providers.map((provider) => (
                <Card key={provider.providerId} className="rounded-xl border">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <h3 className="font-semibold">{provider.name}</h3>
                        <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                          <ExternalLink className="h-3 w-3" />
                          <a
                            href={provider.formUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:underline"
                          >
                            View Application Form
                          </a>
                        </div>
                        <div className="flex flex-wrap gap-1 mt-2">
                          <Badge variant="outline" className="text-xs">
                            Fields: {provider.requirements.fields.length}
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            Uploads: {provider.requirements.uploads.length}
                          </Badge>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        <Badge variant="secondary" className="flex items-center space-x-1">
                          <Clock className="h-3 w-3" />
                          <span>Ready</span>
                        </Badge>
                        <Button
                          onClick={() => handleEnroll(provider.providerId)}
                          disabled={enrolling === provider.providerId}
                          className="rounded-lg"
                        >
                          {enrolling === provider.providerId ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Starting...
                            </>
                          ) : (
                            <>
                              <Play className="mr-2 h-4 w-4" />
                              Start Enrollment
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Enrollment History - Placeholder for future implementation */}
        <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
          <CardHeader>
            <CardTitle>Enrollment History</CardTitle>
            <CardDescription>Previous enrollment attempts for this applicant.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-center py-8 text-muted-foreground">
              <p>No enrollment history available.</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Enrollment Tracking Dialog */}
      <Dialog open={!!trackingEnrollment} onOpenChange={() => setTrackingEnrollment(null)}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Enrollment Progress</DialogTitle>
          </DialogHeader>
          {trackingEnrollment && (
            <EnrollmentTracking enrollmentId={trackingEnrollment} onClose={() => setTrackingEnrollment(null)} />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
