"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { FileUpload } from "@/components/file-upload"
import { Loader2, CheckCircle } from "lucide-react"

const ApplicantFormSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(1, "Phone number is required"),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"),
  address1: z.string().min(1, "Address line 1 is required"),
  address2: z.string().optional(),
  city: z.string().min(1, "City is required"),
  county: z.string().min(1, "County is required"),
  postcode: z.string().min(1, "Postcode is required"),
  courseInterest: z.string().min(1, "Course interest is required"),
  nationalInsurance: z.string().optional(),
  notes: z.string().optional(),
})

type ApplicantFormData = z.infer<typeof ApplicantFormSchema>

interface FileUploads {
  photoKey?: string
  introVideoKey?: string
  resumeKey?: string
}

const courseOptions = [
  "Business & Management",
  "Health & Social Care",
  "Information Technology",
  "Construction & Engineering",
  "Creative Arts & Media",
  "Education & Training",
  "Hospitality & Catering",
  "Beauty & Hairdressing",
  "Motor Vehicle",
  "Other",
]

export function ApplicantForm() {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [uploads, setUploads] = useState<FileUploads>({})
  const { toast } = useToast()

  const form = useForm<ApplicantFormData>({
    resolver: zodResolver(ApplicantFormSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      dob: "",
      address1: "",
      address2: "",
      city: "",
      county: "",
      postcode: "",
      courseInterest: "",
      nationalInsurance: "",
      notes: "",
    },
  })

  const onSubmit = async (data: ApplicantFormData) => {
    setIsSubmitting(true)

    try {
      const response = await fetch("/api/applicants", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...data,
          uploads,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || "Failed to submit application")
      }

      setIsSubmitted(true)
      toast({
        title: "Application Submitted",
        description: "Your application has been successfully submitted. We'll be in touch soon!",
      })
    } catch (error) {
      console.error("Submission error:", error)
      toast({
        title: "Submission Failed",
        description: error instanceof Error ? error.message : "Please try again later.",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleFileUpload = (type: keyof FileUploads, key: string) => {
    setUploads((prev) => ({ ...prev, [type]: key }))
  }

  if (isSubmitted) {
    return (
      <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
        <CardContent className="p-8 text-center space-y-4">
          <CheckCircle className="h-16 w-16 text-green-500 mx-auto" />
          <h2 className="text-2xl font-bold">Application Submitted!</h2>
          <p className="text-muted-foreground">
            Thank you for your application. We'll review your information and contact you within 2-3 business days.
          </p>
          <Button onClick={() => (window.location.href = "/")} variant="outline">
            Return Home
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="rounded-2xl border-0 shadow-lg bg-card/50 backdrop-blur">
      <CardHeader>
        <CardTitle>Application Form</CardTitle>
        <CardDescription>Please fill out all required fields. Fields marked with * are mandatory.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Personal Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Personal Information</h3>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name *</Label>
                <Input id="firstName" {...form.register("firstName")} className="rounded-lg" />
                {form.formState.errors.firstName && (
                  <p className="text-sm text-destructive">{form.formState.errors.firstName.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name *</Label>
                <Input id="lastName" {...form.register("lastName")} className="rounded-lg" />
                {form.formState.errors.lastName && (
                  <p className="text-sm text-destructive">{form.formState.errors.lastName.message}</p>
                )}
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email Address *</Label>
                <Input id="email" type="email" {...form.register("email")} className="rounded-lg" />
                {form.formState.errors.email && (
                  <p className="text-sm text-destructive">{form.formState.errors.email.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number *</Label>
                <Input id="phone" type="tel" {...form.register("phone")} className="rounded-lg" />
                {form.formState.errors.phone && (
                  <p className="text-sm text-destructive">{form.formState.errors.phone.message}</p>
                )}
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="dob">Date of Birth *</Label>
                <Input id="dob" type="date" {...form.register("dob")} className="rounded-lg" />
                {form.formState.errors.dob && (
                  <p className="text-sm text-destructive">{form.formState.errors.dob.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="nationalInsurance">National Insurance Number</Label>
                <Input
                  id="nationalInsurance"
                  {...form.register("nationalInsurance")}
                  placeholder="Optional"
                  className="rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* Address Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Address Information</h3>
            <div className="space-y-2">
              <Label htmlFor="address1">Address Line 1 *</Label>
              <Input id="address1" {...form.register("address1")} className="rounded-lg" />
              {form.formState.errors.address1 && (
                <p className="text-sm text-destructive">{form.formState.errors.address1.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="address2">Address Line 2</Label>
              <Input id="address2" {...form.register("address2")} placeholder="Optional" className="rounded-lg" />
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="city">City *</Label>
                <Input id="city" {...form.register("city")} className="rounded-lg" />
                {form.formState.errors.city && (
                  <p className="text-sm text-destructive">{form.formState.errors.city.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="county">County *</Label>
                <Input id="county" {...form.register("county")} className="rounded-lg" />
                {form.formState.errors.county && (
                  <p className="text-sm text-destructive">{form.formState.errors.county.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="postcode">Postcode *</Label>
                <Input id="postcode" {...form.register("postcode")} className="rounded-lg" />
                {form.formState.errors.postcode && (
                  <p className="text-sm text-destructive">{form.formState.errors.postcode.message}</p>
                )}
              </div>
            </div>
          </div>

          {/* Course Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Course Information</h3>
            <div className="space-y-2">
              <Label htmlFor="courseInterest">Course Interest *</Label>
              <Select onValueChange={(value) => form.setValue("courseInterest", value)}>
                <SelectTrigger className="rounded-lg">
                  <SelectValue placeholder="Select your area of interest" />
                </SelectTrigger>
                <SelectContent>
                  {courseOptions.map((course) => (
                    <SelectItem key={course} value={course}>
                      {course}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.formState.errors.courseInterest && (
                <p className="text-sm text-destructive">{form.formState.errors.courseInterest.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Additional Notes</Label>
              <Textarea
                id="notes"
                {...form.register("notes")}
                placeholder="Tell us more about your goals, experience, or any specific requirements..."
                className="rounded-lg min-h-[100px]"
              />
            </div>
          </div>

          {/* File Uploads */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Supporting Documents</h3>
            <p className="text-sm text-muted-foreground">
              Upload optional documents to support your application. These may be required by specific colleges.
            </p>

            <div className="grid md:grid-cols-3 gap-4">
              <FileUpload
                label="Profile Photo"
                accept="image/*"
                maxSize={5 * 1024 * 1024}
                onUpload={(key) => handleFileUpload("photoKey", key)}
              />
              <FileUpload
                label="Introduction Video"
                accept="video/mp4,video/quicktime"
                maxSize={50 * 1024 * 1024}
                onUpload={(key) => handleFileUpload("introVideoKey", key)}
              />
              <FileUpload
                label="Resume/CV"
                accept="application/pdf"
                maxSize={10 * 1024 * 1024}
                onUpload={(key) => handleFileUpload("resumeKey", key)}
              />
            </div>
          </div>

          <Button type="submit" disabled={isSubmitting} className="w-full rounded-lg text-lg py-6">
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Submitting Application...
              </>
            ) : (
              "Submit Application"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
