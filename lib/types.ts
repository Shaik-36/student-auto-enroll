import { z } from "zod"

// Applicant schema
export const ApplicantSchema = z.object({
  uid: z.string(),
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
  uploads: z
    .object({
      photoKey: z.string().optional(),
      introVideoKey: z.string().optional(),
      resumeKey: z.string().optional(),
    })
    .optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
})

export type Applicant = z.infer<typeof ApplicantSchema>

// Provider schema
export const ProviderSchema = z.object({
  providerId: z.string(),
  name: z.string(),
  formUrl: z.string().url(),
  requirements: z.object({
    fields: z.array(z.string()),
    uploads: z.array(z.string()),
  }),
})

export type Provider = z.infer<typeof ProviderSchema>

// Enrollment schema
export const EnrollmentSchema = z.object({
  id: z.string(),
  uid: z.string(),
  providerId: z.string(),
  status: z.enum(["queued", "running", "paused", "needs_more_info", "submitted", "confirmed", "failed"]),
  result: z
    .object({
      confirmationRef: z.string().optional(),
      confirmationUrl: z.string().optional(),
    })
    .optional(),
  error: z
    .object({
      type: z.string(),
      message: z.string(),
      step: z.string().optional(),
    })
    .optional(),
  artifacts: z
    .object({
      screenshots: z.array(z.string()).optional(),
    })
    .optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export type Enrollment = z.infer<typeof EnrollmentSchema>

// API response types
export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

export interface EnrollmentResponse {
  id?: string
  status: "needs_more_info" | "queued"
  missing?: string[]
}

export interface PresignedUrlResponse {
  url: string
  key: string
  fields?: Record<string, string>
}

// SSE Event types
export interface SSEEvent {
  type: "nav" | "fill" | "click" | "upload" | "pause" | "error" | "screenshot" | "status"
  data: any
  timestamp: string
}
