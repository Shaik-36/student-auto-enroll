// Redact PII from logs and error messages
export function redactPII(obj: any): any {
  if (typeof obj !== "object" || obj === null) {
    return obj
  }

  if (obj instanceof Error) {
    return {
      name: obj.name,
      message: obj.message,
      stack: obj.stack,
    }
  }

  const redacted = { ...obj }
  const piiFields = [
    "email",
    "phone",
    "address1",
    "address2",
    "nationalInsurance",
    "dob",
    "firstName",
    "lastName",
    "postcode",
  ]

  for (const field of piiFields) {
    if (redacted[field]) {
      redacted[field] = "[REDACTED]"
    }
  }

  // Recursively redact nested objects
  for (const key in redacted) {
    if (typeof redacted[key] === "object" && redacted[key] !== null) {
      redacted[key] = redactPII(redacted[key])
    }
  }

  return redacted
}
