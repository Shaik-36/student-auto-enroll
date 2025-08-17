"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useToast } from "@/hooks/use-toast"
import { ArrowLeft, User, MapPin, GraduationCap, FileText, ImageIcon, Video, Download } from "lucide-react"
import { formatDate } from "@/lib/utils"
import { EnrollmentSection } from "@/components/enrollment-section"
import type { Applicant } from "@/lib/types"

interface ApplicantDetailProps {
  uid: string
}

interface ApplicantWithFiles extends Applicant {
  signedUrls?: {
    photoUrl?: string
    introVideoUrl?: string
    resumeUrl?: string
  }
}

export function ApplicantDetail({ uid }: ApplicantDetailProps) {
  const [applicant, setApplicant] = useState<ApplicantWithFiles | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()
  const { toast } = useToast()

  useEffect(() => {
    const fetchApplicant = async () => {
      try {
        const response = await fetch(`/api/applicants/${uid}`)
        const result = await response.json()

        if (!response.ok) {
          throw new Error(result.error || "Failed to fetch applicant")
        }

        setApplicant(result.data)
      } catch (error) {
        console.error("Fetch error:", error)
        toast({
          title: "Error",
          description: "Failed to load applicant details",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    fetchApplicant()
  }, [uid, toast])

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-muted rounded w-1/3 mb-4"></div>
          <div className="h-4 bg-muted rounded w-1/2"></div>
        </div>
        <Card className="rounded-2xl animate-pulse">
          <CardContent className="p-6">
            <div className="h-64 bg-muted rounded"></div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!applicant) {
    return (
      <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
        <CardContent className="p-8 text-center">
          <h2 className="text-xl font-semibold mb-2">Applicant Not Found</h2>
          <p className="text-muted-foreground mb-4">The requested applicant could not be found.</p>
          <Button onClick={() => router.push("/admin")} variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dashboard
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Button variant="ghost" size="sm" onClick={() => router.push("/admin")} className="rounded-lg">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Dashboard
            </Button>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">
            {applicant.firstName} {applicant.lastName}
          </h1>
          <p className="text-muted-foreground">Applied on {formatDate(new Date(applicant.createdAt!))}</p>
        </div>
        <Badge variant="secondary">New Application</Badge>
      </div>

      <Tabs defaultValue="details" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3 rounded-2xl">
          <TabsTrigger value="details" className="rounded-xl">
            Personal Details
          </TabsTrigger>
          <TabsTrigger value="files" className="rounded-xl">
            Documents
          </TabsTrigger>
          <TabsTrigger value="enrollment" className="rounded-xl">
            Enrollment
          </TabsTrigger>
        </TabsList>

        <TabsContent value="details" className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            {/* Personal Information */}
            <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <User className="h-5 w-5" />
                  <span>Personal Information</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">First Name</label>
                    <p className="font-medium">{applicant.firstName}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Last Name</label>
                    <p className="font-medium">{applicant.lastName}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Email</label>
                    <p className="font-medium">{applicant.email}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Phone</label>
                    <p className="font-medium">{applicant.phone}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Date of Birth</label>
                    <p className="font-medium">{applicant.dob}</p>
                  </div>
                  {applicant.nationalInsurance && (
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">National Insurance</label>
                      <p className="font-medium">{applicant.nationalInsurance}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Address Information */}
            <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <MapPin className="h-5 w-5" />
                  <span>Address</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Address Line 1</label>
                  <p className="font-medium">{applicant.address1}</p>
                </div>
                {applicant.address2 && (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Address Line 2</label>
                    <p className="font-medium">{applicant.address2}</p>
                  </div>
                )}
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">City</label>
                    <p className="font-medium">{applicant.city}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">County</label>
                    <p className="font-medium">{applicant.county}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Postcode</label>
                    <p className="font-medium">{applicant.postcode}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Course Information */}
          <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <GraduationCap className="h-5 w-5" />
                <span>Course Information</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Course Interest</label>
                <p className="font-medium">{applicant.courseInterest}</p>
              </div>
              {applicant.notes && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Additional Notes</label>
                  <p className="font-medium whitespace-pre-wrap">{applicant.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="files" className="space-y-6">
          <div className="grid md:grid-cols-3 gap-6">
            {/* Profile Photo */}
            <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2 text-base">
                  <ImageIcon className="h-4 w-4" />
                  <span>Profile Photo</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {applicant.uploads?.photoKey && applicant.signedUrls?.photoUrl ? (
                  <div className="space-y-3">
                    <div className="aspect-square rounded-lg overflow-hidden bg-muted">
                      <img
                        src={applicant.signedUrls.photoUrl || "/placeholder.svg"}
                        alt="Profile"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <Button asChild variant="outline" size="sm" className="w-full rounded-lg bg-transparent">
                      <a href={applicant.signedUrls.photoUrl} target="_blank" rel="noopener noreferrer">
                        <Download className="mr-2 h-3 w-3" />
                        Download
                      </a>
                    </Button>
                  </div>
                ) : (
                  <div className="aspect-square rounded-lg bg-muted flex items-center justify-center">
                    <p className="text-sm text-muted-foreground">No photo uploaded</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Introduction Video */}
            <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2 text-base">
                  <Video className="h-4 w-4" />
                  <span>Introduction Video</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {applicant.uploads?.introVideoKey && applicant.signedUrls?.introVideoUrl ? (
                  <div className="space-y-3">
                    <div className="aspect-video rounded-lg overflow-hidden bg-muted">
                      <video src={applicant.signedUrls.introVideoUrl} controls className="w-full h-full" />
                    </div>
                    <Button asChild variant="outline" size="sm" className="w-full rounded-lg bg-transparent">
                      <a href={applicant.signedUrls.introVideoUrl} target="_blank" rel="noopener noreferrer">
                        <Download className="mr-2 h-3 w-3" />
                        Download
                      </a>
                    </Button>
                  </div>
                ) : (
                  <div className="aspect-video rounded-lg bg-muted flex items-center justify-center">
                    <p className="text-sm text-muted-foreground">No video uploaded</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Resume */}
            <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2 text-base">
                  <FileText className="h-4 w-4" />
                  <span>Resume/CV</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {applicant.uploads?.resumeKey && applicant.signedUrls?.resumeUrl ? (
                  <div className="space-y-3">
                    <div className="aspect-[3/4] rounded-lg bg-muted flex items-center justify-center">
                      <FileText className="h-12 w-12 text-muted-foreground" />
                    </div>
                    <Button asChild variant="outline" size="sm" className="w-full rounded-lg bg-transparent">
                      <a href={applicant.signedUrls.resumeUrl} target="_blank" rel="noopener noreferrer">
                        <Download className="mr-2 h-3 w-3" />
                        View PDF
                      </a>
                    </Button>
                  </div>
                ) : (
                  <div className="aspect-[3/4] rounded-lg bg-muted flex items-center justify-center">
                    <p className="text-sm text-muted-foreground">No resume uploaded</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="enrollment">
          <EnrollmentSection applicant={applicant} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
