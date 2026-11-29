import bundledAppData from '../../../resources/app-data.json'
import { DEFAULT_REQUEST_TIMEOUT } from '../../typings/constants'
import { Language } from '../../typings/types'

export const REMOTE_APP_DATA_URL = 'https://lai19190.github.io/pso2ngs-chat-translator/app-data.json'

/** Returns true if `latestVersion` is strictly newer than `currentVersion` using semver comparison. */
export function isNewerVersion(latestVersion: string, currentVersion: string): boolean {
  const parse = (version: string): { parts: number[]; hasPrerelease: boolean } => {
    const cleaned = version.trim().replace(/^v/i, '')
    const [core, prerelease] = cleaned.split('-', 2)
    const parts = core.split('.').map((part) => {
      const parsed = Number.parseInt(part, 10)
      return Number.isNaN(parsed) ? 0 : parsed
    })
    return { parts, hasPrerelease: Boolean(prerelease) }
  }

  const latest = parse(latestVersion)
  const current = parse(currentVersion)
  const maxLength = Math.max(latest.parts.length, current.parts.length)

  for (let i = 0; i < maxLength; i++) {
    const l = latest.parts[i] ?? 0
    const c = current.parts[i] ?? 0
    if (l > c) return true
    if (l < c) return false
  }

  return !latest.hasPrerelease && current.hasPrerelease
}

export type StampMaps = {
  ja: Record<string, string>
  en: Record<string, string>
}

export type AppData = {
  version: string
  stamps: StampMaps
}

export type StampInfo = {
  name: string
  language: Language.Japanese | Language.English
}

function isValidStampMap(data: unknown): data is Record<string, string> {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return false
  }
  const entries = Object.entries(data)
  return entries.length > 0 && entries.every(([key, value]) => /^\d+$/.test(key) && typeof value === 'string')
}

function isValidAppData(data: unknown): data is AppData {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return false
  }
  const record = data as Record<string, unknown>
  if (typeof record.version !== 'string' || record.version.length === 0) {
    return false
  }
  if (typeof record.stamps !== 'object' || record.stamps === null || Array.isArray(record.stamps)) {
    return false
  }
  const stamps = record.stamps as Record<string, unknown>
  return isValidStampMap(stamps.ja) && isValidStampMap(stamps.en)
}

export class AppDataService {
  private appData: AppData
  private refreshPromise: Promise<boolean> | null = null

  constructor(initialAppData: AppData = bundledAppData) {
    this.appData = {
      version: initialAppData.version,
      stamps: {
        ja: { ...initialAppData.stamps.ja },
        en: { ...initialAppData.stamps.en }
      }
    }
  }

  refresh(url: string = REMOTE_APP_DATA_URL): Promise<boolean> {
    if (this.refreshPromise) {
      return this.refreshPromise
    }

    this.refreshPromise = (async (): Promise<boolean> => {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(DEFAULT_REQUEST_TIMEOUT) })
        if (!response.ok) {
          return false
        }
        const data: unknown = await response.json()
        if (!isValidAppData(data)) {
          return false
        }
        this.appData = {
          version: data.version,
          stamps: {
            ja: { ...data.stamps.ja },
            en: { ...data.stamps.en }
          }
        }
        return true
      } catch (error) {
        console.warn('Failed to fetch remote app data, using bundled data:', error)
        return false
      } finally {
        this.refreshPromise = null
      }
    })()

    return this.refreshPromise
  }

  getLatestVersion(): string {
    return this.appData.version
  }

  getStampInfo(stampId: number, targetLanguage?: Language): StampInfo | undefined {
    const id = String(stampId)
    if (targetLanguage === Language.English && this.appData.stamps.en[id]) {
      return { name: this.appData.stamps.en[id], language: Language.English }
    }
    if (this.appData.stamps.ja[id]) {
      return { name: this.appData.stamps.ja[id], language: Language.Japanese }
    }
    if (this.appData.stamps.en[id]) {
      return { name: this.appData.stamps.en[id], language: Language.English }
    }
    return undefined
  }
}
