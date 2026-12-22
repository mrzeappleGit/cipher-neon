// A night city as two gauges: 100 windows, one for each percent of the usage limit,
// under weather that builds with context.
import type { Gauge, Percent, Sky } from '../types'

const CYAN = '#00F5FF'
const VIOLET = '#C000FF'
const MAGENTA = '#FF0055'
const SNOW = '#A8B9CC'

type Stage = 'cool' | 'warm' | 'hot'

export const stageOf = (percent: number): Stage => (percent >= 80 ? 'hot' : percent >= 50 ? 'warm' : 'cool')

const round = (n: number) => Math.round(n * 10) / 10

const LIGHT: Record<Stage, string> = { cool: CYAN, warm: VIOLET, hot: MAGENTA }

/** December to February, or June to August in the south; `month` counts from 0. */
export const isWinter = (month: number, isSouth: boolean) => (isSouth ? month >= 5 && month <= 7 : month === 11 || month <= 1)

// Outlines on a 1000 x 1000 plot, the street at 940, back to front.
// `roof` is the edge snow settles on, `kit` stands on it, `trim` is drawn on the wall.
// `rows` marks which windows exist: one string a floor, one character a column.
const BUILDINGS = [
  {
    outline: 'M770 1010V170H896L940 214V1010Z', face: '#0C0D15', roof: 'M770 170H896L940 214',
    kit: 'M790 170V142H838V170ZM846 170V150H882V170ZM854 150V62M847 84H861M850 106H858M870 150V112',
    trim: 'M848 196V940M876 196V940M904 208V940M820 186V940M770 186H912M820 418H940M820 610H940M820 802H940M770 560H820M770 700H820M770 840H820',
    size: [12, 20], columns: [828, 856, 884, 912], top: 240, floor: 48,
    rows: ['1101', '1011', '0111', '1100', '1110', '1100', '0110', '1010', '1110', '0110', '1100', '1010', '0110', '1110'],
  },
  {
    outline: 'M600 1010V482L642 440H770V1010Z', face: '#0B0B12', roof: 'M600 482L642 440H770',
    kit: 'M652 440L658 412M692 440L686 412M655 426H689M650 412V376H694V412ZM646 376L672 358L698 376Z',
    trim: 'M604 494H770M618 500V940M624 500V940M614 560H628M614 660H628M614 760H628M614 860H628M695 500V940M636 716H770',
    size: [14, 14], columns: [642, 670, 706, 734], top: 510, floor: 44,
    rows: ['1100', '0011', '0110', '1001', '1100', '0101', '0011', '1010', '0110', '1001'],
  },
  {
    outline: 'M905 1010V456L941 420H1060V1010Z', face: '#0E0F18', roof: 'M905 456L941 420H1060',
    kit: 'M952 420V398H984V420ZM958 398V392H978V398M992 420V372M984 380L1000 372',
    trim: 'M905 468H1000M905 504H1000M905 548H1000M905 592H1000M905 636H1000M905 680H1000M905 724H1000M905 768H1000M905 812H1000M905 856H1000M905 900H1000M953 468V940',
    size: [26, 8], columns: [922, 958], top: 480, floor: 44,
    rows: ['10', '11', '01', '10', '11', '01', '10', '11', '10', '01', '10'],
  },
  {
    outline: 'M450 1010V620H588L624 656V1010Z', face: '#0D0E16', roof: 'M450 620H588L624 656',
    kit: 'M466 620V586H510V620ZM474 620V598H486V620M524 620V604M544 620V604M564 620V604M584 620V604M520 604H588M520 612H588',
    trim: 'M450 636H604M450 664H624M450 698H624M450 732H624M450 766H624M450 800H624M450 834H624M450 868H624M516 664V868M566 664V868M474 940V888H506V940M524 940V888H606V940M524 900H606',
    size: [34, 7], columns: [474, 524, 574], top: 680, floor: 34,
    rows: ['110', '011', '101', '111', '110', '111'],
  },
  {
    outline: 'M270 1010V752L302 720H466V1010Z', face: '#0B0B12', roof: 'M270 752L302 720H466',
    kit: 'M318 720V704H348V720ZM430 720V664M418 672H442M422 684H438',
    trim: 'M274 760H466M348 764V884M374 764V884M348 798H374M348 834H374M348 870H374M350 798L372 764M350 834L372 798M350 870L372 834M300 940V890H338V940M384 940V890H440V940',
    size: [12, 16], columns: [300, 330, 380, 410], top: 770, floor: 36,
    rows: ['1101', '1110', '1111'],
  },
  {
    outline: 'M60 1010V800H260L286 826V1010Z', face: '#0D0E16', roof: 'M60 800H260L286 826',
    kit: 'M90 800V784H122V800ZM140 800V778H150V800ZM206 800V788H238V800Z',
    trim: 'M60 812H272M60 876H286M84 940V888H150V940M168 940V888H196V940M214 940V888H268V940',
    size: [22, 8], columns: [90, 126, 162, 198, 234], top: 836, floor: 22,
    rows: ['10111', '11011'],
  },
  {
    outline: 'M-1400 1010V890H-1180V862H-960V900H-700V872L-684 856H-470V894H-250V866H-90L-70 886H60V1010Z', face: '#0B0B12',
    roof: 'M-1400 890H-1180M-1180 862H-960M-960 900H-700M-700 872L-684 856H-470M-470 894H-250M-250 866H-90L-70 886H60',
    kit: 'M-210 866V850H-170V866ZM-140 866V830M-20 886V872H20V886ZM-620 856V838H-570V856ZM-520 856V822',
    trim: '',
    size: [0, 0], columns: [], top: 0, floor: 0, rows: [],
  },
]

type Window = { x: number; y: number; w: number; h: number; d: string }

/** Every window, in the order they light: from the street up, left to right. */
export const WINDOWS: Window[] = BUILDINGS.flatMap(({ size: [w = 0, h = 0], columns, top, floor, rows }) =>
  rows.flatMap((row, r) =>
    columns.flatMap((x, c) => {
      const y = top + r * floor
      return row[c] === '1' ? [{ x, y, w, h, d: `M${x} ${y}h${w}v${h}h-${w}Z` }] : []
    }),
  ),
).sort((a, b) => b.y - a.y || a.x - b.x)

const draw = (windows: Window[]) => windows.map(w => w.d).join('')
const DARK = draw(WINDOWS)
const SILLS = WINDOWS.map(({ x, y, w, h }) => `M${x - 1} ${y + h + 1}h${w + 2}`).join('')
// Frames, and blinds pulled to different heights, so no two lit rooms match.
const FRAMES = WINDOWS.map(({ x, y, w, h }) => (w > h ? `M${x + w / 2} ${y}v${h}` : `M${x} ${y + Math.round(h * 0.4)}h${w}`)).join('')
const BLINDS = WINDOWS.filter((_, i) => i % 3 === 1).map(({ x, y, w, h }, i) => `M${x} ${y}h${w}v${Math.round(h * (0.3 + (i % 4) * 0.17))}h-${w}Z`).join('')

// Two rows of unlit blocks behind, paler with distance. They carry no windows: only the usage limit lights a room.
const FAR = 'M-1400 1000V800H-1240V760H-1080V812H-900V742H-800V790H-620V730H-520V776H-360V700H-270V752H-120V690H-40V736H70V640H150L170 660V700H250V560H330V610H392V520L410 502H470V590H540V430H606V390H640V500H700V330H748V300H772V420H960V340H1010V1000Z'
const MID = 'M-1400 1000V850H-1200V822H-1010V846H-830V806H-660V838H-430V790L-414 774H-300V826H-150V780H-20V812H40V720H130V770H214V650L232 632H300V690H380V600H440V560H500V640H580V540H640V1000Z'
const CRANE = 'M352 600V424M362 600V424M352 588L362 570L352 552L362 534L352 516L362 498L352 480L362 462L352 444L362 424M300 424H520M357 400L306 424M357 400L500 424M357 400V424M470 424V494M308 424V440H326V424'
const WIRES = 'M430 672Q340 762 206 788M430 672Q448 676 466 640M-140 834Q-20 872 90 790M-520 826Q-330 884 -140 834'

const OUTLINES = BUILDINGS.map(b => b.outline).join('')

const SIGN = 'M712 252L726 238H806V528L792 542H712Z'
const SIGN_TOP = 'M712 250L726 236H806'

// Snow lies in uneven mounds on the flat, thin on a slope, and tapers off at the ends.
const settled = (roof: string, depth: number) => {
  let d = ''
  for (const run of roof.split('M').slice(1)) {
    const points: [number, number][] = []
    for (const step of run.split(/(?=[HL])/)) {
      const [x = 0, y = points[points.length - 1]?.[1] ?? 0] = step.replace(/[HL]/, '').split(' ').map(Number)
      points.push([x, y])
    }
    let top = ''
    points.slice(1).forEach(([x, y], i) => {
      const [fromX, fromY] = points[i]!
      const steps = Math.max(2, Math.round((x - fromX) / 24))
      for (let k = 1; k <= steps; k += 1) {
        const at = (t: number) => {
          const isEnd = (i === 0 && t === 0) || (i === points.length - 2 && t === 1)
          const deep = isEnd ? 0.15 : y === fromY ? 0.8 + 0.35 * Math.sin((fromX + (x - fromX) * t) * 0.083) : 0.5
          return `${round(fromX + (x - fromX) * t)} ${round(fromY + (y - fromY) * t - depth * deep)}`
        }
        top += `${top === '' ? `M${at(0)}` : ''}Q${at((k - 0.5) / steps)} ${at(k / steps)}`
      }
    })
    d += `${top}${points.reverse().map(([x, y]) => `L${x} ${y + 2}`).join('')}Z`
  }
  return d
}

const city = (snow: number) =>
  BUILDINGS.map(
    b => `<path d="${b.kit}" fill="#12131C" stroke="#2A2F3E" stroke-width="2"/>
<path d="${b.outline}" fill="${b.face}"/>
<path d="${b.trim}" fill="none" stroke="#1B1D29" stroke-width="2"/>
${snow > 0 ? `<path d="${settled(b.roof, snow)}" fill="${SNOW}"/>` : `<path d="${b.roof}" fill="none" stroke="#3B4A5C" stroke-width="2"/>`}`,
  ).join('')

// One layer of weather. Each piece is drawn twice, one fall apart, so the loop has no seam.
// It thins out to the left, towards the words.
const fall = (count: number, seed: number, drift: number, piece: (n: number) => string) => {
  let d = ''
  let n = seed
  for (let i = 0; i < count; i += 1) {
    n = (n * 16807) % 2147483647
    const x = Math.round(1010 + drift - (860 + drift) * (n / 2147483647) ** 1.8)
    n = (n * 16807) % 2147483647
    const y = n % 1000
    const p = piece(n)
    d += `M${x} ${y}${p}M${x + drift} ${y - 1000}${p}`
  }
  return d
}

/** How hard it falls: every percent of context adds to it. */
export const weatherOf = (percent: number, isSnow: boolean) => {
  const drift = Math.round(isSnow ? 60 + percent * 2.4 : 50 + percent * 1.6)
  return isSnow
    ? { count: Math.round(30 + percent * 3), drift, seconds: round(24 - percent * 0.13) }
    : { count: Math.round(12 + percent * 1.6), drift, seconds: round(7 - percent * 0.035) }
}

const LAYER = '<svg class="weather" width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="xMaxYMax slice"'

const weather = (percent: number, isSnow: boolean) => {
  const { count, drift, seconds } = weatherOf(percent, isSnow)
  const speed = (slower: number) => `style="animation-duration:${round(seconds * slower)}s"`
  if (isSnow) {
    // Filled chips, not round strokes: hundreds of those halve the frame rate.
    const flake = (size: number) => () => `l${size} ${size}-${size} ${size}-${size}-${size}Z`
    return {
      behind: `${LAYER} fill="${SNOW}"><g class="sway"><path class="fall" ${speed(1.6)} d="${fall(count, 71, drift, flake(1))}" opacity=".75"/></g></svg>`,
      before: `${LAYER} fill="#DCE6F2"><g class="sway"><path class="fall" ${speed(1.15)} d="${fall(Math.round(count / 2), 977, drift, flake(2))}" opacity=".8"/></g><path class="fall" ${speed(0.8)} d="${fall(Math.round(count / 7), 4241, drift, flake(3))}" opacity=".7"/></svg>`,
    }
  }
  const streak = (reach: number) => (n: number) => {
    const long = Math.round((16 + (n % 20)) * reach)
    return `l-${round((long * drift) / 1000)} ${long}`
  }
  const reach = 1 + percent / 100
  return {
    behind: `${LAYER} fill="none" stroke="#8FA6B8"><path class="fall" ${speed(1.5)} d="${fall(count, 71, drift, streak(reach))}" stroke-width=".8" opacity="${round(2 + percent * 0.015) / 10}"/></svg>`,
    before: `${LAYER} fill="none" stroke="#C4D4E2"><path class="fall" ${speed(1)} d="${fall(Math.round(count / 2), 977, drift, streak(reach * 1.5))}" stroke-width="1.3" opacity="${round(2.2 + percent * 0.018) / 10}"/></svg>`,
  }
}

// Stars thin out to the left, towards the words; one in three breathes slowly.
const stars = (count: number, seed: number) => {
  let d = ''
  let n = seed
  for (let i = 0; i < count; i += 1) {
    n = (n * 16807) % 2147483647
    const x = Math.round(1000 - 1700 * (n / 2147483647) ** 1.3)
    n = (n * 16807) % 2147483647
    const size = n % 5 === 0 ? 2 : 1.3
    d += `M${x} ${8 + (n % 500)}l${size} ${size}-${size} ${size}-${size}-${size}Z`
  }
  return d
}
const STARS = `<path d="${stars(120, 71)}" fill="#A8B9CC"/><path class="breathe" d="${stars(50, 977)}" fill="#DCE6F2"/>
<path d="M566 108A42 42 0 1 0 606 170A36 36 0 0 1 566 108Z" fill="#DCE6F2" opacity=".85"/>`

// Flat-bottomed banks with the house chamfer; the first few are always there, the rest gather with context.
const SHAPES = [
  'M0 44L14 30H58V16L72 2H148V18H196L210 32H252L264 44Z',
  'M0 44L10 34H44L54 24H104V10L114 0H164L176 12V26H232L250 44Z',
  'M0 44L18 26H86L98 14H142V30H206V22H262L284 44Z',
]
const BANKS = [[430, 150, 1.5], [60, 250, 1.3], [820, 70, 1.2], [-320, 160, 1.6], [250, 60, 1.2], [560, 290, 1], [-120, 380, 1.1], [-640, 280, 1.5], [330, 370, 0.9], [690, 190, 0.8], [-900, 120, 1.4], [120, 130, 0.8]] as const

const clouds = (percent: number, isStorm: boolean) =>
  BANKS.slice(0, Math.round(4 + percent * 0.08)).map(
    ([x, y, size], i) => `<g class="drift" style="animation-duration:${50 + i * 7}s"><path transform="translate(${x} ${y}) scale(${size} ${round(size * (0.8 + (i % 4) * 0.18))})" d="${SHAPES[i % 3]}" fill="${isStorm ? '#141D27' : '#1C2A36'}" stroke="${isStorm ? '#273645' : '#30455A'}" stroke-width="1.5"/></g>`,
  ).join('')

/** What hangs in the sky, behind every building. */
const heavens = (sky: Sky, percent: number) => {
  if (sky === 'clear') return STARS
  if (sky === 'cloud') return clouds(percent, false)
  // Far-off sheet lightning: a slow swell of light behind the skyline, never a flash.
  if (sky === 'storm') return `<ellipse class="far-light" cx="560" cy="470" rx="620" ry="330" fill="url(#sheet)"/>${clouds(40 + percent * 0.6, true)}`
  return ''
}

const thick = (percent: number) => round(3 + percent * 0.045) / 10

const fog = (percent: number, bands: [number, number][]) =>
  bands.map(([y, high]) => `<path d="M-1500 ${y}H1200V${y + high}H-1500Z" fill="url(#mist)" opacity="${thick(percent)}"/>`).join('')

// Only the far patches move: anything moving in front would redraw the whole city each frame.
const patches = (percent: number) =>
  ([[640, 560, 330, 70], [180, 680, 420, 80], [900, 420, 260, 60]] as const).map(
    ([x, y, w, h], i) => `<g class="drift" style="animation-duration:${26 + i * 7}s"><ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="url(#patch)" opacity="${thick(percent)}"/></g>`,
  ).join('')

// With real weather a dry sky can't show context, so a small plate above the sign does.
const plate = (context: Percent) => {
  const color = LIGHT[stageOf(context ?? 0)]
  return `<path d="M730 212V238M788 212V238" stroke="#3B4A5C" stroke-width="3"/>
<path d="M712 172L722 162H806V202L796 212H712Z" fill="#0A0A0F" stroke="${color}" stroke-width="2"/>
<g font-family="'JetBrains Mono', Consolas, monospace" text-anchor="middle"><text x="759" y="181" font-size="14" fill="#ECECF4">context</text><text x="759" y="203" font-size="18" font-weight="700" fill="${color}">${context === null ? '--' : `${Math.floor(context)}%`}</text></g>`
}

const WORDS = { five_hour: ['5-hour', 'limit'], seven_day: ['weekly', 'limit'], context: ['context', 'used'] }

const sign = (limit: Gauge, isHot: boolean, snow: number) => {
  const glyphs = limit === null ? ['-', '-'] : [...String(limit.percent), '%']
  const color = isHot ? MAGENTA : CYAN
  const first = 372 - (glyphs.length * 54) / 2 + 44
  const words = limit === null ? ['usage', 'limit'] : WORDS[limit.kind]

  return `<path d="M806 290H822M806 390H822M806 490H822" stroke="#3B4A5C" stroke-width="5"/>
${snow > 0 ? `<path d="${settled(SIGN_TOP, snow + 2)}" fill="${SNOW}"/>` : ''}
<g fill="none" stroke="${color}" stroke-linejoin="round"><path d="${SIGN}" stroke-width="26" opacity=".05"/><path d="${SIGN}" stroke-width="12" opacity=".1"/></g>
<path d="${SIGN}" fill="#0A0A0F" stroke="${color}" stroke-width="3"/>
<path d="M719 256L729 246H799V525L789 535H719Z" fill="${color}" fill-opacity=".05" stroke="${color}" stroke-opacity=".3"/>
<g font-family="'JetBrains Mono', Consolas, monospace" text-anchor="middle" fill="${color}">
<g font-size="52" font-weight="700">${glyphs.map((g, i) => `<text x="759" y="${first + i * 54}">${g}</text>`).join('')}</g>
<g font-size="17" fill="#ECECF4">${words.map((w, i) => `<text x="759" y="${506 + i * 20}">${w}</text>`).join('')}</g>
</g>`
}

const street = (lights: { color: string; d: string }[], isHot: boolean, sky: Sky, lit: number, context: number) => {
  if (sky === 'snow') {
    const y = Math.round(944 - context * 0.16)
    const ground = `M-1400 1010V${y}Q-1100 ${y - 9} -820 ${y + 2}T-300 ${y}T40 ${y + 3}T300 ${y - 2}T520 ${y + 3}T760 ${y - 3}T1100 ${y}V1010Z`
    return `<path d="${ground}" fill="#2A3646"/>
<path d="M-1400 1010V${y + 26}Q-1000 ${y + 14} -600 ${y + 26}T100 ${y + 24}T600 ${y + 28}T1100 ${y + 22}V1010Z" fill="#1C2430"/>
<path d="${ground}" fill="url(#bounce)" opacity="${round(1 + lit * 0.02) / 10}"/>`
  }
  // The wet street holds the lit rooms upside down, broken by ripples; a dry one only hints at them.
  return `<path d="M-1400 940H1100V1010H-1400Z" fill="#0B1016"/>
<g transform="matrix(1 0 0 -.085 0 1022)" opacity="${sky === 'rain' || sky === 'storm' ? '.6' : '.25'}">${lights.map(l => `<path d="${l.d}" fill="${l.color}" stroke="${l.color}" stroke-width="5"/>`).join('')}<path d="${SIGN}" fill="${isHot ? MAGENTA : CYAN}" opacity=".35"/></g>
<path d="M-1400 951H1100M-1400 964H1100M-1400 980H1100" stroke="#0B1016" stroke-width="3" stroke-dasharray="70 18 130 30 40 12"/>
<path d="M-1400 940H1100" stroke="#3B4A5C" stroke-width="2"/>`
}

/** The whole backdrop: `limit` lights the city and `context` drives the weather. */
export const scene = (limit: Gauge, context: Percent, sky: Sky, isLive = false): string => {
  const isSnow = sky === 'snow'
  const lit = limit?.percent ?? 0
  const used = context ?? 0
  // A storm starts out as hard as a third-full shower.
  const storm = sky === 'storm' ? 30 + used * 0.7 : used
  const name = stageOf(lit)
  const isHot = name === 'hot'
  // Snow settles deeper on every roof as context fills.
  const snow = isSnow ? round(3 + storm * 0.13) : 0
  const { drift } = weatherOf(storm, isSnow)
  const { behind, before } = sky === 'rain' || sky === 'snow' || sky === 'storm' ? weather(storm, isSnow) : { behind: '', before: '' }
  // A window keeps the colour of the stage it came on in.
  const lights = ([['cool', 0, 50], ['warm', 50, 80], ['hot', 80, 100]] as const)
    .filter(([, from]) => lit > from)
    .map(([stage, from, to]) => ({ color: LIGHT[stage], d: draw(WINDOWS.slice(from, Math.min(lit, to))) }))

  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
<style>
.fall { animation: fall 9s linear infinite; }
.sway { animation: sway 7s ease-in-out infinite alternate; }
@keyframes fall { to { transform: translate(-${drift}px, 1000px); } }
${sky === 'clear' ? '.breathe { animation: breathe 6s ease-in-out infinite alternate; }\n@keyframes breathe { from { opacity: .35; } to { opacity: .95; } }\n' : ''}${sky === 'cloud' || sky === 'fog' || sky === 'storm' ? '.drift { animation: drift 50s ease-in-out infinite alternate; }\n@keyframes drift { from { transform: translateX(-45px); } to { transform: translateX(45px); } }\n' : ''}${sky === 'storm' ? '.far-light { opacity: 0; animation: far-light 17s ease-in-out infinite; }\n@keyframes far-light { 0%, 70%, 100% { opacity: 0; } 82% { opacity: .5; } }\n' : ''}@keyframes sway { from { transform: translateX(-9px); } to { transform: translateX(9px); } }
@media (max-width: 900px) { .subject, .weather { opacity: .35; } }
</style>
<rect width="100%" height="100%" fill="#0A0A0F"/>
<svg width="100%" height="100%" viewBox="0 0 1600 1000" preserveAspectRatio="none">
<defs>
<radialGradient id="top" cx=".5" cy="-.1" r="1" gradientTransform="translate(-.1 0) scale(1.2 .8)"><stop offset="0" stop-color="${CYAN}" stop-opacity=".1"/><stop offset=".6" stop-color="${CYAN}" stop-opacity="0"/></radialGradient>
<radialGradient id="foot" cx="0" cy="1.1" r="1"><stop offset="0" stop-color="${LIGHT[name]}" stop-opacity=".12"/><stop offset=".6" stop-color="${LIGHT[name]}" stop-opacity="0"/></radialGradient>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset=".05" stop-color="#1B2C38" stop-opacity="0"/><stop offset=".85" stop-color="#1B2C38"/></linearGradient>
<linearGradient id="side" x1="0" y1="0" x2="1" y2="0"><stop offset=".15" stop-color="#fff" stop-opacity="0"/><stop offset=".4" stop-color="#fff" stop-opacity=".2"/><stop offset=".85" stop-color="#fff"/></linearGradient>
<mask id="right"><rect width="1600" height="1000" fill="url(#side)"/></mask>
</defs>
<rect width="1600" height="1000" fill="url(#top)"/><rect width="1600" height="1000" fill="url(#foot)"/>
<rect width="1600" height="1000" fill="url(#sky)" mask="url(#right)"/>
</svg>
<svg class="subject" width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="xMaxYMax meet" overflow="visible">
<defs>
<linearGradient id="fade" gradientUnits="userSpaceOnUse" x1="-500" y1="0" x2="660" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".6" stop-color="#fff" stop-opacity=".4"/><stop offset="1" stop-color="#fff"/></linearGradient>
${sky === 'storm' ? '<radialGradient id="sheet"><stop offset="0" stop-color="#7FB8C8" stop-opacity=".5"/><stop offset="1" stop-color="#7FB8C8" stop-opacity="0"/></radialGradient>' : ''}${sky === 'fog' ? '<radialGradient id="patch"><stop offset="0" stop-color="#8FA6B8" stop-opacity=".5"/><stop offset="1" stop-color="#8FA6B8" stop-opacity="0"/></radialGradient><linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8FA6B8" stop-opacity="0"/><stop offset=".6" stop-color="#8FA6B8" stop-opacity=".45"/><stop offset="1" stop-color="#8FA6B8" stop-opacity="0"/></linearGradient>' : ''}<mask id="clear" maskUnits="userSpaceOnUse" x="-1400" y="0" width="2500" height="1010"><rect x="-1400" width="2500" height="1010" fill="url(#fade)"/></mask>
</defs>
<g mask="url(#clear)">
${heavens(sky, used)}<path d="${FAR}" fill="#16222D"/><path d="${CRANE}" fill="none" stroke="#1A2834" stroke-width="3"/><path d="${MID}" fill="#111A23"/>${sky === 'fog' ? fog(used, [[380, 260], [560, 280]]) + patches(used) : ''}
</g>
</svg>
${behind}
<svg class="subject" width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="xMaxYMax meet" overflow="visible">
<defs>
<linearGradient id="bounce" gradientUnits="userSpaceOnUse" x1="0" y1="940" x2="0" y2="420"><stop offset="0" stop-color="${LIGHT[name]}" stop-opacity=".5"/><stop offset="1" stop-color="${LIGHT[name]}" stop-opacity="0"/></linearGradient>
</defs>
<g mask="url(#clear)">
${city(snow)}
<path d="${OUTLINES}" fill="url(#bounce)" opacity="${round(lit * 0.03) / 10}"/>
<path d="${WIRES}" fill="none" stroke="#232836" stroke-width="2"/>
<path d="${DARK}" fill="#1C1E2A"/>
<g fill="none" stroke-linejoin="round">${lights.map(l => `<path d="${l.d}" stroke="${l.color}" stroke-width="16" opacity=".06"/><path d="${l.d}" stroke="${l.color}" stroke-width="7" opacity=".12"/>`).join('')}</g>
${lights.map(l => `<path class="lit" d="${l.d}" fill="${l.color}"/>`).join('')}
<path d="${BLINDS}" fill="#0C0D15" opacity=".62"/>
<path d="${FRAMES}" stroke="#0C0D15" stroke-width="1.6"/>
${isSnow ? `<path d="${SILLS}" stroke="${SNOW}" stroke-width="${round(1 + storm * 0.02)}" opacity=".8"/>` : ''}
${street(lights, isHot, sky, lit, storm)}
${sky === 'fog' ? fog(used, [[660, 220], [800, 190]]) : ''}
${sign(limit, isHot, snow)}
${isLive && limit?.kind !== 'context' ? plate(context) : ''}
</g>
</svg>
${before}
</svg>`
}
