import { chromium, type Browser, type Page } from "playwright"
import { logger } from "./utils/logger"
import { redactPII } from "./utils/security"
import { loadAdapter } from "./utils/adapterLoader"
import { fetchApplicantData } from "./utils/apiClient"
import { uploadScreenshot } from "./utils/s3Client"

interface EnrollmentJob {
  id: string
  uid: string
  providerId: string
  createdAt: string
}

interface AdapterStep {
  action: "goto" | "waitFor" | "fill" | "select" | "click" | "upload" | "assertVisible" | "pauseForHuman" | "sleep"
  target?: string
  value?: string
  by?: "label" | "role" | "selector" | "text"
  timeout?: number
  description?: string
}

interface RunResult {
  success: boolean
  result?: {
    confirmationRef?: string
    confirmationUrl?: string
  }
  error?: {
    type: string
    message: string
    step?: string
  }
  artifacts?: {
    screenshots?: string[]
  }
}

export async function runAdapter(job: EnrollmentJob): Promise<RunResult> {
  let browser: Browser | null = null
  let page: Page | null = null
  const screenshots: string[] = []

  try {
    logger.info(
      "Starting enrollment automation:",
      redactPII({
        jobId: job.id,
        providerId: job.providerId,
      }),
    )

    // Load adapter configuration
    const adapter = await loadAdapter(job.providerId)
    if (!adapter) {
      throw new Error(`Adapter not found for provider: ${job.providerId}`)
    }

    // Fetch applicant data
    const applicant = await fetchApplicantData(job.uid)
    if (!applicant) {
      throw new Error("Applicant data not found")
    }

    // Launch browser
    browser = await chromium.launch({
      headless: process.env.PLAYWRIGHT_HEADLESS !== "false",
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-accelerated-2d-canvas",
        "--no-first-run",
        "--no-zygote",
        "--disable-gpu",
      ],
    })

    page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    })

    // Set up page event handlers
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        logger.warn("Browser console error:", msg.text())
      }
    })

    // Execute adapter steps
    for (let i = 0; i < adapter.steps.length; i++) {
      const step = adapter.steps[i]

      try {
        await sendEvent(job.id, {
          type: "status",
          data: {
            step: i + 1,
            total: adapter.steps.length,
            description: step.description || step.action,
          },
        })

        await executeStep(page, step as AdapterStep, applicant, job.id)

        // Take screenshot after important steps
        if (["goto", "fill", "click", "upload"].includes(step.action) && process.env.SCREENSHOTS === "true") {
          const screenshotUrl = await captureScreenshot(page, job.id, i)
          if (screenshotUrl) {
            screenshots.push(screenshotUrl)
          }
        }
      } catch (error) {
        logger.error(
          "Step execution failed:",
          redactPII({
            jobId: job.id,
            step: i + 1,
            action: step.action,
            error: error instanceof Error ? error.message : "Unknown error",
          }),
        )

        return {
          success: false,
          error: {
            type: "step_execution_error",
            message: error instanceof Error ? error.message : "Step execution failed",
            step: `${step.action} (step ${i + 1})`,
          },
          artifacts: { screenshots },
        }
      }
    }

    // Try to extract confirmation details
    const result = await extractConfirmationDetails(page)

    logger.info(
      "Enrollment automation completed successfully:",
      redactPII({
        jobId: job.id,
        hasConfirmation: !!result.confirmationRef,
      }),
    )

    return {
      success: true,
      result,
      artifacts: { screenshots },
    }
  } catch (error) {
    logger.error(
      "Enrollment automation failed:",
      redactPII({
        jobId: job.id,
        error: error instanceof Error ? error.message : "Unknown error",
      }),
    )

    return {
      success: false,
      error: {
        type: "automation_error",
        message: error instanceof Error ? error.message : "Automation failed",
      },
      artifacts: { screenshots },
    }
  } finally {
    if (page) await page.close()
    if (browser) await browser.close()
  }
}

async function executeStep(page: Page, step: AdapterStep, applicant: any, jobId: string) {
  const timeout = step.timeout || 30000

  switch (step.action) {
    case "goto":
      await sendEvent(jobId, { type: "nav", data: { url: step.target } })
      await page.goto(step.target!, { waitUntil: "networkidle", timeout })
      break

    case "waitFor":
      await page.waitForSelector(step.target!, { timeout })
      break

    case "fill":
      const fillValue = resolveValue(step.value!, applicant)
      const fillLocator = getLocator(page, step.target!, step.by)

      await sendEvent(jobId, {
        type: "fill",
        data: { target: step.target, by: step.by, value: "[REDACTED]" },
      })

      await fillLocator.fill(fillValue)
      break

    case "select":
      const selectValue = resolveValue(step.value!, applicant)
      const selectLocator = getLocator(page, step.target!, step.by)

      await sendEvent(jobId, {
        type: "fill",
        data: { target: step.target, by: step.by, type: "select" },
      })

      await selectLocator.selectOption(selectValue)
      break

    case "click":
      const clickLocator = getLocator(page, step.target!, step.by)

      await sendEvent(jobId, {
        type: "click",
        data: { target: step.target, by: step.by },
      })

      await clickLocator.click()
      break

    case "upload":
      const fileKey = resolveValue(step.value!, applicant)
      if (fileKey) {
        // In a real implementation, you'd download the file from S3 first
        await sendEvent(jobId, {
          type: "upload",
          data: { target: step.target, file: "[FILE]" },
        })

        const uploadLocator = getLocator(page, step.target!, step.by)
        // This would need to be implemented with actual file handling
        logger.warn("File upload not fully implemented in demo")
      }
      break

    case "assertVisible":
      const assertLocator = getLocator(page, step.target!, step.by)
      await assertLocator.waitFor({ state: "visible", timeout })
      break

    case "pauseForHuman":
      await sendEvent(jobId, {
        type: "pause",
        data: { reason: "human_intervention_required", message: step.description },
      })

      logger.info("Pausing for human intervention:", step.description)
      // In production, this would wait for admin to resume
      await page.waitForTimeout(5000) // Demo: just wait 5 seconds
      break

    case "sleep":
      const sleepTime = Number.parseInt(step.value || "1000")
      await page.waitForTimeout(sleepTime)
      break

    default:
      throw new Error(`Unknown action: ${(step as any).action}`)
  }
}

function getLocator(page: Page, target: string, by = "selector") {
  switch (by) {
    case "label":
      return page.getByLabel(target)
    case "role":
      return page.getByRole(target as any)
    case "text":
      return page.getByText(target)
    case "selector":
    default:
      return page.locator(target)
  }
}

function resolveValue(template: string, applicant: any): string {
  // Simple template resolution - replace {{field}} with applicant data
  return template.replace(/\{\{(\w+(?:\.\w+)*)\}\}/g, (match, path) => {
    const value = path.split(".").reduce((obj: any, key: string) => obj?.[key], applicant)
    return value || ""
  })
}

async function extractConfirmationDetails(page: Page) {
  // Try to find confirmation reference or URL on the page
  const result: any = {}

  try {
    // Look for common confirmation patterns
    const confirmationSelectors = [
      '[data-testid*="confirmation"]',
      '[class*="confirmation"]',
      '[id*="confirmation"]',
      'h1:has-text("confirmation")',
      'h2:has-text("confirmation")',
      ".success",
      ".confirmation",
    ]

    for (const selector of confirmationSelectors) {
      try {
        const element = await page.locator(selector).first()
        if (await element.isVisible()) {
          const text = await element.textContent()
          if (text) {
            // Extract reference number patterns
            const refMatch = text.match(/(?:ref|reference|confirmation)[\s#:]*([A-Z0-9-]+)/i)
            if (refMatch) {
              result.confirmationRef = refMatch[1]
            }
          }
        }
      } catch {
        // Continue to next selector
      }
    }

    // Try to get current URL as confirmation URL
    const currentUrl = page.url()
    if (currentUrl.includes("confirmation") || currentUrl.includes("success")) {
      result.confirmationUrl = currentUrl
    }
  } catch (error) {
    logger.warn("Failed to extract confirmation details:", error)
  }

  return result
}

async function captureScreenshot(page: Page, jobId: string, stepIndex: number): Promise<string | null> {
  try {
    const screenshot = await page.screenshot({
      fullPage: false,
      type: "png",
    })

    const screenshotUrl = await uploadScreenshot(screenshot, jobId, stepIndex)

    await sendEvent(jobId, {
      type: "screenshot",
      data: { url: screenshotUrl, step: stepIndex },
    })

    return screenshotUrl
  } catch (error) {
    logger.error("Failed to capture screenshot:", redactPII(error))
    return null
  }
}

async function sendEvent(jobId: string, event: any) {
  try {
    const response = await fetch(`${process.env.API_BASE}/api/runs/${jobId}/events`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.WORKER_AUTH_TOKEN}`,
      },
      body: JSON.stringify({
        events: [
          {
            ...event,
            timestamp: new Date().toISOString(),
          },
        ],
        workerToken: process.env.WORKER_AUTH_TOKEN,
      }),
    })

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }
  } catch (error) {
    logger.error("Failed to send event:", redactPII(error))
  }
}
