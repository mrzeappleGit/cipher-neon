import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionUsage, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'
import { findPlace, skyAt } from './live'
import type { Place } from './live'
import { isWinter, scene } from './scene'
import type { Gauge, Percent, Sky } from '../types'

const fill = atom({ plugin: 'cipher-neon', key: 'percent' } as const, null as Percent)
const shown = atom({ plugin: 'cipher-neon', key: 'limit' } as const, null as Gauge)
// The real weather; null without a city, or when the lookup fails, and the seasons take over.
const real = atom({ plugin: 'cipher-neon', key: 'sky' } as const, null as Sky | null)

const HALF_HOUR = 30 * 60 * 1000

const { theme, problems } = makeColors({
  label: 'Cipher Neon',
  only: 'dark',
  roles: { accent: '#00F5FF', danger: '#FF5470', success: '#2EE6A6', warning: '#FFB454', pro: '#C000FF' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0A0A0F',
        'surface-1': '#0F0F16',
        'surface-2': '#14141C',
        'surface-3': '#1A1A24',
        'text-primary': '#ECECF4',
        'text-secondary': '#B8B8C8',
        'text-muted': '#9292A6',
      },
    },
  },
})

const LOOK: ThemeSetArgs = {
  colors: theme,
  overrideColorScheme: 'dark',
  backdrop: { scene: 'core', glass: { blur: 14, tint: '#0A0A0F', opacity: 0.6 } },
}

// Near-solid fills: words stay readable where a row crosses the core.
const STYLE: ThemeSetArgs['style'] = {
  Heading: { fontWeight: 'semibold', letterSpacing: 0.2 },
  UserMessage: {
    color: '#ECECF4',
    backgroundColor: '#14141C',
    paddingX: 18,
    paddingY: 12,
    // The house chamfer on two corners.
    fill: {
      vector: {
        viewBox: 48,
        slice: 14,
        paths: [
          { d: 'M12 0H48V36L36 48H0V12Z', color: '#14141C' },
          { d: 'M12.2 .5H47.5V35.8L35.8 47.5H.5V12.2Z', strokeWidth: 1, color: '#14646C' },
        ],
      },
    },
  },
  AssistantMessage: { color: '#ECECF4', backgroundColor: '#0A0A0FE8', radius: 10, paddingX: 14, paddingY: 6 },
  ToolUse: { color: '#B8B8C8', backgroundColor: '#0F0F16F0', borderColor: '#2A2A38', radius: 6, paddingX: 10 },
}

const NAMES = { five_hour: '5-hour limit', seven_day: 'Weekly limit', context: 'Context' }

/** The 5-hour limit, else the weekly one, else context for an account with neither. */
const gaugeOf = (limits: SessionUsage['rateLimits'], context: Percent): Gauge => {
  for (const kind of ['five_hour', 'seven_day'] as const) {
    const found = limits.find(limit => limit.kind === kind)
    if (found !== undefined) {
      // Rounded down, so 100% means the limit is reached.
      return { kind, percent: Math.min(100, Math.floor(found.percentUsed)) }
    }
  }
  return context === null ? null : { kind: 'context', percent: Math.min(100, Math.floor(context)) }
}

const show = async ($: EngineInterface, { context, rateLimits }: Pick<SessionUsage, 'context' | 'rateLimits'>) => {
  const percent = context.percent ?? null
  if ((await read($, fill)) !== percent) {
    await update($, fill, () => percent)
  }

  const limit = gaugeOf(rateLimits, percent)
  const was = await read($, shown)
  if (was?.kind !== limit?.kind || was?.percent !== limit?.percent) {
    await update($, shown, () => limit)
  }
}

// Kept while the module is loaded; a new city in the settings loads it afresh.
let place: Place | null = null
let isUnknown = false

const lookOutside = async ($: EngineInterface, city: string) => {
  let sky: Sky | null = null
  try {
    if (city !== '' && !isUnknown) {
      place ??= await findPlace($, city)
      if (place === null) {
        isUnknown = true
        $.ui.toast("Cipher Neon couldn't find your city, so the weather follows the seasons.")
      } else {
        sky = await skyAt($, place)
      }
    }
  } catch (error) {
    // The debug log alone: offline, this comes round every half hour.
    $.ui.log(`No live weather: ${String(error)}`, { to: 'debug' })
  }
  if ((await read($, real)) !== sky) {
    await update($, real, () => sky)
  }
}

export const register: Register = (on, options) => {
  const city = typeof options.city === 'string' ? options.city.trim() : ''

  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }

    try {
      await $.theme.set({ ...LOOK, style: STYLE })
    } catch (error) {
      // An older build refuses `style`; the rest of the look still stands.
      $.ui.log(String(error))
      await $.theme.set(LOOK)
    }

    await show($, await $.session.usage())
    // Not awaited: a slow network never holds up a session.
    void lookOutside($, city)
    if (city !== '') {
      $.clock.every(HALF_HOUR, () => void lookOutside($, city))
    }
    return next(e)
  })

  // After each turn, and when a limit moves; right after a compaction there is no context reading, so the weather calms.
  on('session.measure', async ($, e, next) => {
    await show($, e)
    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.plugin !== 'cipher-neon') {
      return next(e)
    }
    const percent = await read($, fill)
    const limit = await read($, shown)
    const month = new Date(await $.clock.now()).getMonth()
    const live = await read($, real)
    const sky = live ?? (isWinter(month, options.winter === 'June to August') ? 'snow' : 'rain')
    const { Svg } = $.ui.resolve(e)

    return (
      <Svg
        source={scene(limit, percent, sky, live !== null)}
        alt={`${limit === null ? 'Usage limit, no reading yet' : `${NAMES[limit.kind]}, ${limit.percent}% used`}.${limit?.kind === 'context' ? '' : percent === null ? ' Context, no reading yet.' : ` Context, ${percent}% used.`}${live === null ? '' : ` Weather now: ${live}.`}`}
        isInteractive
      />
    )
  })
}
