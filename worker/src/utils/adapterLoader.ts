import { promises as fs } from "fs"
import path from "path"

interface AdapterStep {
  action: string
  target?: string
  value?: string
  by?: string
  timeout?: number
  description?: string
}

interface Adapter {
  providerId: string
  name: string
  formUrl: string
  steps: AdapterStep[]
}

export async function loadAdapter(providerId: string): Promise<Adapter | null> {
  try {
    const adapterPath = path.join(__dirname, "../../adapters", `${providerId}.json`)
    const adapterData = await fs.readFile(adapterPath, "utf-8")
    const adapter: Adapter = JSON.parse(adapterData)

    console.log(`Loaded adapter for provider: ${providerId}`)
    return adapter
  } catch (error) {
    console.error(`Failed to load adapter for provider ${providerId}:`, error)
    return null
  }
}
