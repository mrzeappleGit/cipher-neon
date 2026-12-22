/** Context used, 0 to 100; null before the first reading. */
export type Percent = number | null

/** What the city shows, `percent` a whole 0 to 100; null before the first reading. */
export type Gauge = { kind: 'five_hour' | 'seven_day' | 'context'; percent: number } | null

declare module 'claude-code' {
  interface PluginState {
    'cipher-neon': { percent: Percent; limit: Gauge }
  }
}
