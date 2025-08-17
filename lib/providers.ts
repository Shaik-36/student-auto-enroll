import type { Provider } from "./types"
import providersData from "../data/providers.json"

export const providers: Provider[] = providersData as Provider[]

export function getProvider(providerId: string): Provider | undefined {
  return providers.find((p) => p.providerId === providerId)
}

export function validateRequirements(applicant: any, provider: Provider): string[] {
  const missing: string[] = []

  // Check required fields
  for (const field of provider.requirements.fields) {
    if (field.includes("*")) {
      // Wildcard field (e.g., "address.*")
      const baseField = field.replace(".*", "")
      const hasAnyAddressField = ["address1", "address2", "city", "county", "postcode"].some((addr) => applicant[addr])
      if (!hasAnyAddressField) {
        missing.push(baseField)
      }
    } else if (field.includes(".")) {
      // Nested field (e.g., "address.postcode")
      const [parent, child] = field.split(".")
      if (!applicant[child]) {
        missing.push(field)
      }
    } else {
      // Regular field
      if (!applicant[field]) {
        missing.push(field)
      }
    }
  }

  // Check required uploads
  for (const upload of provider.requirements.uploads) {
    const isOptional = upload.endsWith("?")
    const uploadKey = upload.replace("?", "") + "Key"

    if (!isOptional && (!applicant.uploads || !applicant.uploads[uploadKey])) {
      missing.push(upload)
    }
  }

  return missing
}
