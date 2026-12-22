// Today's weather in the city a person typed in, from Open-Meteo (CC BY 4.0, no account needed).
import type { EngineInterface } from 'claude-code'

import type { Sky } from '../types'

/** The sky for a WMO weather code; null for a code this theme does not know. */
export const skyOf = (code: unknown): Sky | null => {
  if (typeof code !== 'number') return null
  if (code === 0 || code === 1) return 'clear'
  if (code === 2 || code === 3) return 'cloud'
  if (code === 45 || code === 48) return 'fog'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow'
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain'
  if (code >= 95 && code <= 99) return 'storm'
  return null
}

async function get($: EngineInterface, url: string) {
  const { ok, status, text } = await $.http.fetch(url, { timeoutMs: 10_000 })
  if (!ok) throw new Error(`Open-Meteo answered ${status}`)
  return JSON.parse(text)
}

export type Place = { latitude: number; longitude: number }

/** Where the city is; null when the service knows no such place. */
export async function findPlace($: EngineInterface, city: string): Promise<Place | null> {
  const found = await get($, `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&format=json`)
  const { latitude, longitude } = found?.results?.[0] ?? {}
  return Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : null
}

export async function skyAt($: EngineInterface, { latitude, longitude }: Place): Promise<Sky | null> {
  const now = await get($, `https://api.open-meteo.com/v1/forecast?latitude=${latitude.toFixed(1)}&longitude=${longitude.toFixed(1)}&current=weather_code`)
  return skyOf(now?.current?.weather_code)
}
