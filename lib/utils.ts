import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import crypto from "crypto"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Generate stable UID from email using HMAC-SHA256
export function generateUID(email: string): string {
  const normalizedEmail = email.toLowerCase().trim()
  const hmac = crypto.createHmac("sha256", process.env.ID_SALT!)
  hmac.update(normalizedEmail)
  return hmac.digest("hex").slice(0, 32)
}

// Redact PII from logs
export function redactPII(obj: any): any {
  if (typeof obj !== "object" || obj === null) {
    return obj
  }

  const redacted = { ...obj }
  const piiFields = ["email", "phone", "address1", "address2", "nationalInsurance", "dob"]

  for (const field of piiFields) {
    if (redacted[field]) {
      redacted[field] = "[REDACTED]"
    }
  }

  return redacted
}

// Generate secure random token
export function generateSecureToken(length = 32): string {
  return crypto.randomBytes(length).toString("hex")
}

// Hash for idempotent operations
export function generateIdempotentHash(uid: string, providerId: string): string {
  return crypto.createHash("sha256").update(`${uid}:${providerId}`).digest("hex")
}

// Format date for display
export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

// Validate postcode format (basic UK postcode validation)
export function isValidPostcode(postcode: string): boolean {
  const postcodeRegex = /^[A-Z]{1,2}[0-9][A-Z0-9]? ?[0-9][A-Z]{2}$/i
  return postcodeRegex.test(postcode.trim())
}
