// Checks of Rainfaller's rules (npm run check). Node runs this directly; no test framework.
// The readings are made up to test the rules.

import { chartScale, compareSummary, longDate, shareSentence, type CmpRow } from '../src/lib/compare.ts'
import { clock, miles, mm, oneDecimal } from '../src/lib/format.ts'
import { answered, cmpRows, startAsking, type Row } from '../src/lib/nearby.ts'
import { outwardCode } from '../src/lib/place.ts'
import { askSeconds, askSince, figures, MIN_DAYS } from '../src/lib/rain.ts'
import { state, summary } from '../src/lib/summary.ts'
import { ukInstant } from '../src/lib/ukTime.ts'
import { stripData, stripTop } from '../src/lib/strip.ts'
import { stripSentence } from '../src/lib/compare.ts'
import { TRIES, withRetries, worthRetry } from '../src/lib/load.ts'

let failed = 0
let passed = 0
function check(name: string, fn: () => void) {
  try {
    fn()
    passed++
  } catch (e) {
    failed++
    console.log(`FAIL ${name}: ${(e as Error).message}`)
  }
}
function eq<T>(got: T, want: T) {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`)
}

const at = (date: string, h: number, m = 0) => ukInstant(date, h).getTime() + m * 60_000

/** 15-minute readings from `from` to `to` (UK clock), each `v` mm. */
function series(date: string, fromH: number, toH: number, toM: number, v: number) {
  const out: { t: number; v: number }[] = []
  for (let t = at(date, fromH) + 15 * 60_000; t <= at(date, toH, toM); t += 15 * 60_000) out.push({ t, v })
  return out
}

check('rounding', () => {
  eq(oneDecimal(4.55), '4.6')
  eq(oneDecimal(0.04), '0.0')
  eq(oneDecimal(15.05), '15.1')
  eq(mm(0.4), '0.4 mm')
})

check('clock times', () => {
  eq(clock(at('2026-11-17', 9, 15)), '9.15am')
  eq(clock(at('2026-11-17', 12)), 'midday')
  eq(clock(at('2026-11-17', 0)), 'midnight')
  eq(clock(at('2026-11-17', 15)), '3pm')
  eq(clock(at('2026-07-01', 21, 30)), '9.30pm')
})

check('miles', () => {
  eq(miles(0.4), 'less than 1 mile')
  eq(miles(1.2), '1 mile')
  eq(miles(12.6), '13 miles')
})

check('postcodes', () => {
  eq(outwardCode('rg4 7hn'), 'RG4')
  eq(outwardCode('RG1'), 'RG1')
  eq(outwardCode('sw1a1aa'), 'SW1A')
})

check('ask since: midnight 14 days back, BST and GMT', () => {
  eq(askSince(new Date(at('2026-11-17', 10))), '2026-11-03T00:00:00Z')
  eq(askSince(new Date(at('2026-07-20', 10))), '2026-07-05T23:00:00Z')
  eq(askSince(new Date(at('2026-11-17', 10)), 47), '2026-11-03T00:00:47Z')
  eq(askSince(new Date(at('2026-11-17', 10)), 5000), '2026-11-03T00:14:59Z') // never past the first reading
})

check('ask seconds: the same all quarter-hour on opening, different on each Refresh', () => {
  const a = askSeconds(new Date(at('2026-11-17', 10, 1)), false)
  eq(askSeconds(new Date(at('2026-11-17', 10, 14)), false), a)
  eq(askSeconds(new Date(at('2026-11-17', 10, 16)), false) === a, false)
  const r1 = askSeconds(new Date(at('2026-11-17', 10, 1)), true)
  eq(askSeconds(new Date(at('2026-11-17', 10, 1) + 1000), true) === r1, false)
  for (let t = 0; t < 86_400_000; t += 7_777_000) {
    for (const refresh of [false, true]) {
      const v = askSeconds(new Date(at('2026-11-17', 0) + t), refresh)
      if (v < 0 || v >= 900) throw new Error(`out of range ${v}`)
    }
  }
})

check('today, last hour, the midnight reading belongs to yesterday', () => {
  const now = new Date(at('2026-11-17', 9, 20))
  const rs = [...series('2026-11-16', 0, 24 - 1, 45, 0), { t: at('2026-11-17', 0), v: 5 }, ...series('2026-11-17', 0, 9, 15, 0.1)]
  const f = figures(rs, now)
  eq(f.latest, at('2026-11-17', 9, 15))
  eq(f.today, 3.7) // 37 readings from 00:15 to 09:15
  eq(f.hour, 0.4)
  eq(f.yesterday, 0) // midnight's 5 mm ends at 00:00, after 09:15 yesterday
})

check('fortnight average: each day to the same clock time; needs ten days', () => {
  const now = new Date(at('2026-11-17', 10))
  const rs: { t: number; v: number }[] = []
  // 12 earlier days: 1 mm by 6am, then 9 mm after 10am.
  for (let k = 1; k <= 12; k++) {
    const d = new Date(at('2026-11-17', 12) - k * 86_400_000).toISOString().slice(0, 10)
    rs.push({ t: at(d, 6), v: 1 }, { t: at(d, 18), v: 9 })
  }
  rs.push({ t: at('2026-11-17', 9), v: 2 })
  const f = figures(rs, now)
  eq(f.days, 12)
  eq(f.average, 1)
  eq(f.yesterday, 1)
  const short = figures(rs.filter((r) => r.t > at('2026-11-17', 12) - (MIN_DAYS - 1) * 86_400_000 - 43_200_000), now)
  eq(short.average, null)
})

check('a day counts only if the gauge reported at or after that time', () => {
  const now = new Date(at('2026-11-17', 10))
  // Yesterday the gauge stopped at 8am.
  const rs = [{ t: at('2026-11-16', 6), v: 1 }, { t: at('2026-11-16', 8), v: 1 }, { t: at('2026-11-17', 9), v: 1 }]
  eq(figures(rs, now).yesterday, null)
})

check('impossible readings left out', () => {
  const now = new Date(at('2026-11-17', 10))
  const f = figures([{ t: at('2026-11-17', 8), v: 60 }, { t: at('2026-11-17', 9), v: 1 }, { t: at('2026-11-17', 9, 15), v: -1 }], now)
  eq(f.today, 1)
  eq(f.rejected, 2)
})

check('no readings since midnight', () => {
  const now = new Date(at('2026-11-17', 0, 10))
  eq(figures([{ t: at('2026-11-17', 0), v: 1 }], now).today, null)
})

check('just after midnight: the whole of yesterday', () => {
  const rs = [...series('2026-11-16', 0, 23, 45, 0.1), { t: at('2026-11-17', 0), v: 0.5 }]
  const f = figures(rs, new Date(at('2026-11-17', 0, 20)))
  eq(f.today, null)
  eq(f.yesterdayWhole, 10) // 95 readings of 0.1 and 0.5 at midnight
  eq(f.yesterdayComplete, true)
  const g = figures(rs.slice(0, -1), new Date(at('2026-11-17', 0, 20)))
  eq(g.yesterdayWhole, 9.5)
  eq(g.yesterdayComplete, false)
  eq(g.yesterdayEnd, at('2026-11-16', 23, 45))
})

check('state', () => {
  eq(state(1.04, 1.0), null) // both shown as 1.0
  eq(state(1.2, 1.0), 'wetter')
  eq(state(0.2, 1.0), 'drier')
  eq(state(1, null), null)
})

const g = (name: string, hour: number | null, today: number | null, average: number | null) => ({ name, hour, today, average })

check("summary: John's wording", () => {
  eq(
    summary([
      g('Reading University', 0.2, 13.7, 0.5), g('Cleeve', 0, 8.2, 0.4), g('Yattendon', 0.4, 10, 0.7), g('Bracknell', 0.1, 9, 0.6),
      g('Benson', 0, 11, 0.5), g('Basingstoke', 0, 9, 0.5), g('Camberley', 0.3, 12, 0.5), g('Stokenchurch', 0, 9.5, 0.5),
    ]),
    [
      'There was rain in the last hour at four of the eight gauges, the highest of them, at Yattendon, recording 0.4 mm.',
      "The range of rainfall recorded so far today is 8.2 to 13.7 mm. All eight gauges had recorded more than the fortnight's average by this time.",
    ],
  )
})

check('summary: one gauge, ties, no rain, some without an average', () => {
  eq(summary([g('A', 0.2, 1, null), g('B', 0, 0, 0.5)])[0], 'There was rain in the last hour at one of the two gauges, A, recording 0.2 mm.')
  eq(summary([g('A', 0.2, 1, 0.5), g('B', 0.2, 2, 0.5)])[0], 'There was rain in the last hour at both gauges, each recording 0.2 mm.')
  eq(summary([g('A', 0.3, 1, 0.5), g('B', 0.2, 2, 0.5)])[0], 'There was rain in the last hour at both gauges, the higher of the two, at A, recording 0.3 mm.')
  eq(summary([g('A', 0, 0, 0.5), g('B', 0, 0, 0.5)]), [
    'There was no rain in the last hour at either gauge.',
    'Neither gauge has recorded any rain so far today.',
  ])
  eq(summary([g('A', 0, 2, 0.5), g('B', 0, 1, null), g('C', 0, 0.1, 0.5)])[1],
    "The range of rainfall recorded so far today is 0.1 to 2.0 mm. One of the three gauges had recorded more than the fortnight's average by this time.")
})

const eight = (f: (i: number) => ReturnType<typeof g>) => [0, 1, 2, 3, 4, 5, 6, 7].map(f)
const names = 'ABCDEFGH'

check('summary: late or missing gauges are counted among the eight', () => {
  const gs = eight((i) => (i < 2 ? g(names[i], null, i === 0 ? null : 3, null) : g(names[i], 0, 3, 0.5)))
  eq(summary(gs), [
    "Two gauges' readings are late or missing. There was no rain in the last hour at the other six gauges.",
    "The seven gauges with readings today have all recorded 3.0 mm so far. Six of the eight gauges had recorded more than the fortnight's average by this time.",
  ])
  const wet = eight((i) => (i === 0 ? g('A', null, 3, 0.5) : g(names[i], i === 3 ? 0.4 : 0, 3 + i, 0.5)))
  eq(summary(wet)[0], "There was rain in the last hour at one of the eight gauges, D, recording 0.4 mm. One gauge's readings are late or missing.")
  eq(summary(eight((i) => g(names[i], null, null, null))), ['The readings for all eight gauges are late or missing.'])
})

check('summary: equal figures and ties', () => {
  eq(summary(eight((i) => g(names[i], 0, 2, 0.5)))[1], "All eight gauges have recorded 2.0 mm so far today. All eight gauges had recorded more than the fortnight's average by this time.")
  eq(summary(eight((i) => g(names[i], i < 3 ? 0.1 : 0, 2 + i, 0.5)))[0], 'There was rain in the last hour at three of the eight gauges, A, B and C, each recording 0.1 mm.')
  eq(summary(eight((i) => g(names[i], 0.1, 2 + i, 0.5)))[0], 'There was rain in the last hour at all eight gauges, each recording 0.1 mm.')
  eq(summary(eight((i) => g(names[i], i < 4 ? (i < 2 ? 0.4 : 0.1) : 0, 2 + i, 0.5)))[0],
    'There was rain in the last hour at four of the eight gauges, the highest of them, at A and B, recording 0.4 mm.')
})

check('summary: one gauge with an average', () => {
  eq(summary(eight((i) => g(names[i], 0, 2 + i, i === 0 ? 5 : null)))[1],
    "The range of rainfall recorded so far today is 2.0 to 9.0 mm. The one gauge with an average, A, hadn't recorded more than the fortnight's average by this time.")
})

check('summary: just after midnight, yesterday instead', () => {
  const y = (name: string, whole: number | null) => ({ ...g(name, 0, null, null), yesterdayWhole: whole })
  eq(summary(eight((i) => y(names[i], 2 + i)))[1], "No readings from today have arrived yet. Yesterday's rainfall ranged from 2.0 to 9.0 mm.")
  eq(summary(eight((i) => y(names[i], 0)))[1], 'No readings from today have arrived yet. Yesterday, all eight gauges recorded no rain.')
  eq(summary(eight((i) => y(names[i], null))).length, 1)
})

const cr = (name: string, today: number | null, hour: number | null): CmpRow => ({ name, today, hour, late: false, failed: false })
const eightOf = (vs: number[], h: number) => vs.map((v, i) => cr(`G${i}`, v, h))

check("compare: John's summary, wetter place first", () => {
  const rg4 = { code: 'RG4', place: 'Caversham', rows: eightOf([13, 9.7, 12.3, 9.1, 8.8, 12, 13.7, 12.9], 0.05) }
  const pe38 = { code: 'PE38', place: 'Downham Market', rows: eightOf([28.2, 23.4, 20.6, 21.7, 23.6, 23.5, 27.2, 7.4], 0.1) }
  eq(compareSummary(rg4, pe38), ['So far today the eight gauges nearest PE38 have averaged 22.0 mm, and those nearest RG4 11.4 mm. In the last hour: PE38 0.1 mm, RG4 0.1 mm.'])
  eq(compareSummary(pe38, rg4)[0].startsWith('So far today the eight gauges nearest PE38'), true)
})

check('compare: gauges without readings, a place with none', () => {
  const a = { code: 'RG4', place: null, rows: [cr('A', 2, 0), cr('B', null, null), cr('C', 4, null)] }
  const b = { code: 'TR21', place: null, rows: [cr('D', null, null)] }
  eq(compareSummary(a, b), ['So far today the two gauges nearest RG4 with readings have averaged 3.0 mm. There are no readings yet today from the gauges nearest TR21.'])
  eq(compareSummary(b, { ...b, code: 'NE66' }), ['There are no readings yet today from the gauges nearest TR21 or NE66.'])
})

check('compare: chart scale', () => {
  eq(chartScale(28.2), { max: 30, ticks: [0, 10, 20, 30] })
  eq(chartScale(13.7), { max: 20, ticks: [0, 5, 10, 15, 20] })
  eq(chartScale(0), { max: 1, ticks: [0, 0.5, 1] })
  eq(chartScale(4.2), { max: 5, ticks: [0, 1, 2, 3, 4, 5] })
})

check('compare: date and the shared sentence', () => {
  eq(longDate(at('2026-11-17', 11, 15)), 'Tuesday November 17th')
  eq(longDate(at('2026-07-01', 0, 30)), 'Wednesday July 1st')
  const p = (code: string, k: number) => ({ code, place: null, rows: eightOf(Array(k).fill(1), 0) })
  eq(shareSentence(p('RG4', 8), p('PE38', 8), at('2026-11-17', 11)), 'Rain so far on Tuesday November 17th at the eight gauges nearest RG4 and PE38, from Rainfaller.')
  eq(shareSentence(p('RG4', 8), p('PE38', 7), at('2026-11-22', 11)), 'Rain so far on Sunday November 22nd at the gauges nearest RG4 and PE38, from Rainfaller.')
})

check('strip: slots, the midnight reading belongs to yesterday, the heaviest is the latest if tied', () => {
  const d = '2026-11-18'
  const raw = [
    { t: at(d, 0), v: 0.6 }, // stamped midnight: yesterday's
    { t: at(d, 0, 15), v: 0.2 }, // midnight to 12.15am: slot 0
    { t: at(d, 7, 45), v: 1.4 },
    { t: at(d, 19, 45), v: 1.4 },
    { t: at(d, 20, 0), v: 0 },
  ]
  const s = stripData(raw, new Date(at(d, 21)))
  eq(s.slots, 96)
  eq(s.marks.map((m) => m.slot), [0, 30, 78])
  eq(s.upTo, 80)
  eq(s.heaviest?.t, at(d, 19, 45))
  eq(s.ticks.map((t) => t.slot), [24, 48, 72])
})

check('strip: the days the clocks change have 92 and 100 slots', () => {
  eq(stripData([], new Date(at('2026-03-29', 12))).slots, 92)
  eq(stripData([], new Date(at('2026-10-25', 12))).slots, 100)
  eq(stripData([], new Date(at('2026-10-25', 12))).ticks.map((t) => t.slot), [28, 52, 76])
})

check('strip: one scale, at least 1 mm', () => {
  const d = '2026-11-18'
  const wet = stripData([{ t: at(d, 3), v: 2.4 }], new Date(at(d, 9)))
  const dry = stripData([{ t: at(d, 3), v: 0.2 }], new Date(at(d, 9)))
  eq(stripTop([wet, dry, undefined]), 2.4)
  eq(stripTop([dry]), 1)
})

check('strip share sentence', () => {
  eq(stripSentence('RG4', 8, at('2026-11-18', 21)), 'Rain in each 15 minutes on Wednesday November 18th at the eight gauges nearest RG4, from Rainfaller.')
})

async function checkAsync(name: string, fn: () => Promise<void>) {
  try {
    await fn()
    passed++
  } catch (e) {
    failed++
    console.log(`FAIL ${name}: ${(e as Error).message}`)
  }
}

/** Runs withRetries with answers given in turn (an Error is thrown), a pretend clock and waits. */
async function tryWith(answers: (string | Error)[], ms = 20_000, takes = 500) {
  let clock = 0
  const asked: number[] = []
  const result = await withRetries(
    async (a) => {
      asked.push(a)
      clock += takes
      const x = answers[a]
      if (x instanceof Error) throw x
      return x
    },
    ms,
    undefined,
    async (w) => void (clock += w),
    () => clock,
  ).catch((e: Error) => `gave up: ${e.message}`)
  return { result, asked }
}

await checkAsync('retry: which failures are asked again', async () => {
  eq([new TypeError('Failed to fetch'), new Error('503 from x'), new Error('429 from x'), new Error('404 from x'), new Error('The operation was aborted')].map(worthRetry), [true, true, true, false, false])
})

await checkAsync('retry: refused twice, then answered, each time a different question', async () => {
  eq(await tryWith([new Error('503 from ea'), new TypeError('Failed to fetch'), 'ok']), { result: 'ok', asked: [0, 1, 2] })
})

await checkAsync('retry: gives up after five tries, waits 1, 2, 4 and 6 seconds', async () => {
  const no = new Error('503 from ea')
  eq(TRIES, 5)
  // Quick refusals (half a second each): 2.5 + 13 seconds of waiting, inside the 20 allowed.
  eq(await tryWith([no, no, no, no, no, 'never'], 20_000, 500), { result: 'gave up: 503 from ea', asked: [0, 1, 2, 3, 4] })
})

await checkAsync('retry: not for a missing page, nor past the time allowed', async () => {
  eq(await tryWith([new Error('404 from ea'), 'ok']), { result: 'gave up: 404 from ea', asked: [0] })
  // Slow refusals: 8 seconds each leaves too little of the 20 for a third try (8 + 1 + 8 + 2 + 2).
  const slow = new Error('503 from ea')
  eq((await tryWith([slow, slow, 'ok'], 20_000, 8_000)).asked, [0, 1])
})

check('comparison refresh: what is shown stays while asking, and a refused gauge keeps its readings', () => {
  const at = Date.parse('2026-12-31T10:16:00Z')
  const g = { id: 'a', live: 'a', name: 'A', line: '', e: 0, n: 0 }
  const fig = { latest: at, today: 2, hour: 1 } as Row['fig']
  const rows: Row[] = [{ gauge: g, miles: 1, dir: 'N', status: 'done', fig }, { gauge: g, miles: 2, dir: 'N', status: 'failed' }]
  const going = startAsking(rows, true, at, new Date(at + 60_000))
  eq(going.map((r) => [r.status, r.asking, r.fig?.today]), [['done', true, 2], ['failed', true, undefined]])
  eq(cmpRows(going).map((r) => [r.loading, r.asking]), [[false, true], [false, true]])
  eq(going.map((r) => answered(r, null)).map((r) => [r.status, r.asking, !!r.kept]), [['done', false, true], ['failed', false, false]])
  const got = answered(going[1], { fig })
  eq([got.status, got.asking, got.kept, got.fig?.today], ['done', false, false, 2])
  // The page's own Refresh, and any Refresh after midnight, start from nothing.
  eq(startAsking(rows, false, at, new Date(at)).map((r) => [r.status, r.fig]), [['loading', undefined], ['loading', undefined]])
  eq(startAsking(rows, true, at, new Date(at + 14 * 3_600_000)).map((r) => r.status), ['loading', 'loading'])
})

console.log(`${passed} passed, ${failed} failed`)
if (failed) process.exit(1)
