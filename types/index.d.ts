/** Context used, 0 to 100; null before the first reading. */
export type Percent = number | null

/** What the city shows, `percent` a whole 0 to 100; null before the first reading. */
export type Gauge = { kind: 'five_hour' | 'seven_day' | 'context'; percent: number } | null

/** What the sky is doing. */
export type Sky = 'rain' | 'snow' | 'clear' | 'cloud' | 'fog' | 'storm'

declare module 'claude-code' {
  interface PluginState {
    'cipher-neon': { percent: Percent; limit: Gauge; sky: Sky | null }
  }
}
