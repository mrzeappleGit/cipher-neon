import { expect, test } from 'claude-code/testing'

import type { Gauge, Sky } from '../types'
import { skyOf } from '../hooks/live'
import { isWinter, scene, stageOf, weatherOf, WINDOWS } from '../hooks/scene'

const five = (percent: number): Gauge => ({ kind: 'five_hour', percent })

const SKIES: Sky[] = ['rain', 'snow', 'clear', 'cloud', 'fog', 'storm']

const BACKDROP = {
  plugin: 'cipher-neon',
  component: 'Backdrop',
  requestId: 'backdrop',
  surface: 'desktop',
  props: { scene: 'core', plugin: 'cipher-neon', glass: false },
} as const

test('stages change at 50 and 80', () => {
  expect([0, 49, 50, 79, 80, 100].map(stageOf)).toEqual(['cool', 'cool', 'warm', 'warm', 'hot', 'hot'])
})

test('every fill draws inside the size a still scene may have', () => {
  for (const sky of SKIES) {
    for (const p of [null, 0, 1, 50, 100]) {
      expect(scene(p === null ? null : five(p), p, sky, true).length < 55000).toBe(true)
      expect(/NaN|undefined/.test(scene(p === null ? null : five(p), p, sky, true))).toBe(false)
    }
  }
})

test('there are 100 windows, and one lights for each percent, from the street up', () => {
  expect(WINDOWS.length).toBe(100)
  expect(new Set(WINDOWS.map(w => w.d)).size).toBe(100)
  expect(WINDOWS.every((w, i) => i === 0 || w.y <= WINDOWS[i - 1]!.y)).toBe(true)

  for (const p of [0, 1, 49, 50, 51, 79, 80, 81, 100]) {
    const paths = [...scene(five(p), 30, 'rain').matchAll(/class="lit" d="([^"]*)" fill="([^"]*)"/g)]
    const drawn = paths.map(m => m[1]).join('')
    expect(drawn).toBe(WINDOWS.slice(0, p).map(w => w.d).join(''))
    expect(paths.map(m => m[2])).toEqual(['#00F5FF', '#C000FF', '#FF0055'].slice(0, p > 80 ? 3 : p > 50 ? 2 : p > 0 ? 1 : 0))
  }
})

test('it snows from December to February and rains the rest of the year', () => {
  expect(Array.from({ length: 12 }, (_, m) => m).filter(m => isWinter(m, false))).toEqual([0, 1, 11])
  expect(Array.from({ length: 12 }, (_, m) => m).filter(m => isWinter(m, true))).toEqual([5, 6, 7])
  expect(scene(five(40), 40, 'snow')).not.toBe(scene(five(40), 40, 'rain'))
})

test('every percent brings more rain and more snow, falling faster', () => {
  for (const isSnow of [false, true]) {
    for (let p = 1; p <= 100; p += 1) {
      const [was, now] = [weatherOf(p - 1, isSnow), weatherOf(p, isSnow)]
      expect(now.count > was.count).toBe(true)
      expect(now.seconds <= was.seconds).toBe(true)
    }
  }
})

test('context changes the weather and nothing else; the sign names the limit it shows', () => {
  const city = (source: string) => source.replace(/<style>[\s\S]*?<\/style>|<svg class="weather"[\s\S]*?<\/svg>/g, '')
  expect(scene(five(40), 10, 'rain')).not.toBe(scene(five(40), 90, 'rain'))
  expect(city(scene(five(40), 10, 'rain'))).toBe(city(scene(five(40), 90, 'rain')))

  expect(scene(five(40), 10, 'rain')).toContain('>5-hour<')
  expect(scene({ kind: 'seven_day', percent: 40 }, 10, 'rain')).toContain('>weekly<')
})

test('before a reading the city is dark and the sign is blank', () => {
  expect(/class="lit"|%<\/text>/.test(scene(null, 60, 'rain'))).toBe(false)
})

const reading = (percent: number | undefined, rateLimits: { kind: string; percentUsed: number }[]) => ({
  context: { window: 200000, percent },
  rateLimits,
})

const JULY = new Date(2026, 6, 15).getTime()

test('shows the 5-hour limit, then weekly, then context, and is blank with none', async ($, on) => {
  let usage = reading(42, [{ kind: 'seven_day', percentUsed: 12 }, { kind: 'five_hour', percentUsed: 61.9 }])
  let now = JULY
  on('clock.now', () => ({ value: now }))
  on('session.usage', () => ({ value: { startedAt: 0, ...usage } }))
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'backdrop' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.measure', (_, e) => ({ changed: e.changed }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(BACKDROP)
  const alt = async () => (await ui.find({ type: 'Svg' }))?.props.alt
  const source = async () => (await ui.find({ type: 'Svg' }))?.props.source
  const measure = async (next: typeof usage) => {
    usage = next
    await $.session.measure({ ...usage, changed: ['context', 'rateLimits'] })
  }
  expect(await alt()).toBe('5-hour limit, 61% used. Context, 42% used.')
  expect(await source()).toBe(scene(five(61), 42, 'rain'))

  now = new Date(2026, 11, 22).getTime()
  await measure(reading(undefined, [{ kind: 'seven_day', percentUsed: 83 }]))
  expect(await alt()).toBe('Weekly limit, 83% used. Context, no reading yet.')
  expect(await source()).toBe(scene({ kind: 'seven_day', percent: 83 }, null, 'snow'))

  await measure(reading(27, [{ kind: 'spend_limit', percentUsed: 140 }]))
  expect(await alt()).toBe('Context, 27% used.')

  await measure(reading(undefined, []))
  expect(await alt()).toBe('Usage limit, no reading yet. Context, no reading yet.')
  await ui.unmount()
})

test('the winter setting moves snow to June', { options: { winter: 'June to August' } }, async ($, on) => {
  on('clock.now', () => ({ value: JULY }))
  on('session.usage', () => ({ value: { startedAt: 0, ...reading(42, [{ kind: 'five_hour', percentUsed: 61 }]) } }))
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'backdrop' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(BACKDROP)
  expect((await ui.find({ type: 'Svg' }))?.props.source).toBe(scene(five(61), 42, 'snow'))
  await ui.unmount()
})

test('weather codes map to skies, and an unknown one to none', () => {
  expect([0, 1, 2, 3, 45, 48, 51, 65, 67, 71, 77, 80, 82, 85, 86, 95, 99].map(skyOf)).toEqual([
    'clear', 'clear', 'cloud', 'cloud', 'fog', 'fog', 'rain', 'rain', 'rain', 'snow', 'snow', 'rain', 'rain', 'snow', 'snow', 'storm', 'storm',
  ])
  expect([4, 100, undefined, '61'].map(skyOf)).toEqual([null, null, null, null])
})

test('only real weather puts context on a plate, and never beside a sign that already shows it', () => {
  expect(scene(five(40), 62, 'clear', true)).toContain('>context<')
  expect(scene(five(40), 62, 'clear', true)).toContain('>62%<')
  expect(scene(five(40), 62, 'rain').includes('>context<')).toBe(false)
  expect(scene({ kind: 'context', percent: 62 }, 62, 'clear', true).match(/>context</g)?.length).toBe(1)
})

const CITY = { options: { city: ' Portland, Maine ' } }
declare const setTimeout: (fn: () => void, ms: number) => unknown
const settle = async (isDone: () => Promise<boolean>) => {
  for (let i = 0; i < 200 && !(await isDone()); i += 1) await new Promise<void>(resolve => { setTimeout(resolve, 5) })
}

test('a city brings its real weather every half hour, and a failed lookup brings back the season', CITY, async ($, on) => {
  const asked: string[] = []
  let code: number | null = 45
  let tick = () => {}
  on('clock.now', () => ({ value: JULY }))
  on('clock.every', async (_, e) => {
    expect(e.ms).toBe(1_800_000)
    await new Promise<void>(resolve => { tick = resolve })
    return { value: undefined }
  })
  on('http.fetch', (_, e) => {
    asked.push(e.url)
    const body = e.url.includes('geocoding') ? { results: [{ latitude: 43.6591, longitude: -70.2568 }] } : { current: { weather_code: code } }
    return { value: { status: code === null ? 503 : 200, ok: code !== null, headers: {}, text: JSON.stringify(body) } }
  })
  on('ui.log', (_, e) => {
    expect(e.to).toBe('debug')
    return { value: undefined }
  })
  on('session.usage', () => ({ value: { startedAt: 0, ...reading(42, [{ kind: 'five_hour', percentUsed: 61 }]) } }))
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'backdrop' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(BACKDROP)
  const source = async () => (await ui.find({ type: 'Svg' }))?.props.source
  await settle(async () => (await source()) === scene(five(61), 42, 'fog', true))
  expect((await ui.find({ type: 'Svg' }))?.props.alt).toBe('5-hour limit, 61% used. Context, 42% used. Weather now: fog.')
  expect(asked).toEqual([
    'https://geocoding-api.open-meteo.com/v1/search?name=Portland%2C%20Maine&count=1&format=json',
    'https://api.open-meteo.com/v1/forecast?latitude=43.7&longitude=-70.3&current=weather_code',
  ])

  code = null
  tick()
  await settle(async () => (await source()) === scene(five(61), 42, 'rain'))
  expect(await source()).toBe(scene(five(61), 42, 'rain'))
  expect(asked.length).toBe(3)
  await ui.unmount()
})
