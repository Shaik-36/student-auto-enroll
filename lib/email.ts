import { Client } from "postmark"
import type { Applicant, Enrollment } from "./types"
import { getProvider } from "./providers"

const postmarkClient = process.env.POSTMARK_TOKEN ? new Client(process.env.POSTMARK_TOKEN) : null

interface EmailData {
  applicant: Applicant
  enrollment: Enrollment
  type: "success" | "failure"
}

export async function sendEnrollmentEmail({ applicant, enrollment, type }: EmailData) {
  const provider = getProvider(enrollment.providerId)
  if (!provider) {
    throw new Error("Provider not found")
  }

  const isSuccess = type === "success"
  const subject = isSuccess ? `Enrollment Successful - ${provider.name}` : `Enrollment Issue - ${provider.name}`

  const htmlBody = isSuccess
    ? `
    <h2>Great news, ${applicant.firstName}!</h2>
    <p>Your enrollment application has been successfully submitted to <strong>${provider.name}</strong>.</p>
    
    ${
      enrollment.result?.confirmationRef
        ? `
      <p><strong>Confirmation Reference:</strong> ${enrollment.result.confirmationRef}</p>
    `
        : ""
    }
    
    ${
      enrollment.result?.confirmationUrl
        ? `
      <p><a href="${enrollment.result.confirmationUrl}" target="_blank">View your application status</a></p>
    `
        : ""
    }
    
    <p>The college will contact you directly regarding next steps in the enrollment process.</p>
    
    <hr>
    <p><small>This is an automated message from FreeCourses enrollment system.</small></p>
  `
    : `
    <h2>Enrollment Update - ${applicant.firstName}</h2>
    <p>We encountered an issue while processing your enrollment application to <strong>${provider.name}</strong>.</p>
    
    ${
      enrollment.error
        ? `
      <p><strong>Issue:</strong> ${enrollment.error.message}</p>
    `
        : ""
    }
    
    <p>Our team has been notified and will review your application manually. We'll contact you within 24 hours with an update.</p>
    
    <hr>
    <p><small>This is an automated message from FreeCourses enrollment system.</small></p>
  `

  const textBody = isSuccess
    ? `
    Great news, ${applicant.firstName}!
    
    Your enrollment application has been successfully submitted to ${provider.name}.
    
    ${enrollment.result?.confirmationRef ? `Confirmation Reference: ${enrollment.result.confirmationRef}\n` : ""}
    ${enrollment.result?.confirmationUrl ? `View status: ${enrollment.result.confirmationUrl}\n` : ""}
    
    The college will contact you directly regarding next steps.
  `
    : `
    Enrollment Update - ${applicant.firstName}
    
    We encountered an issue while processing your enrollment application to ${provider.name}.
    
    ${enrollment.error ? `Issue: ${enrollment.error.message}\n` : ""}
    
    Our team will review your application manually and contact you within 24 hours.
  `

  if (postmarkClient) {
    // Send via Postmark in production
    await postmarkClient.sendEmail({
      From: process.env.FROM_EMAIL || "noreply@freecourses.gov.uk",
      To: applicant.email,
      Subject: subject,
      HtmlBody: htmlBody,
      TextBody: textBody,
      MessageStream: "outbound",
    })
  } else {
    // Log to console in development
    console.log("=== EMAIL NOTIFICATION ===")
    console.log(`To: ${applicant.email}`)
    console.log(`Subject: ${subject}`)
    console.log(`Body: ${textBody}`)
    console.log("========================")
  }

  // Send admin notification for failures
  if (!isSuccess && process.env.ADMIN_EMAIL) {
    const adminSubject = `Enrollment Failure - ${provider.name} - ${applicant.firstName} ${applicant.lastName}`
    const adminBody = `
      Enrollment failed for applicant:
      
      Name: ${applicant.firstName} ${applicant.lastName}
      Email: ${applicant.email}
      Provider: ${provider.name}
      Enrollment ID: ${enrollment.id}
      
      Error: ${enrollment.error?.message || "Unknown error"}
      Step: ${enrollment.error?.step || "Unknown step"}
      
      Please review and take appropriate action.
    `

    if (postmarkClient) {
      await postmarkClient.sendEmail({
        From: process.env.FROM_EMAIL || "noreply@freecourses.gov.uk",
        To: process.env.ADMIN_EMAIL,
        Subject: adminSubject,
        TextBody: adminBody,
        MessageStream: "outbound",
      })
    } else {
      console.log("=== ADMIN EMAIL NOTIFICATION ===")
      console.log(`To: ${process.env.ADMIN_EMAIL}`)
      console.log(`Subject: ${adminSubject}`)
      console.log(`Body: ${adminBody}`)
      console.log("===============================")
    }
  }
}
