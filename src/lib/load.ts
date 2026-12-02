// Where the figures come from (SPEC §6 and §7). The gauge list and postcode districts come from
// Hindcaster's site (option A, John, November 17th 2026), with this site's own copy as a safety
// net (public/data/, copied by hand for now; a monthly job to refresh it is still to be built).
// The readings come straight from the Environment Agency, asked by the visitor's own browser.

export type Gauge = { id: string; live: string; m?: string; name: string; line: string; e: number; n: number }
export type GaugeFile = { made: string; credits: string[]; gauges: Gauge[] }
export type OutcodeFile = { credits: string[]; outcodes: Record<string, [number, number, string | null]> }

const HINDCASTER = 'https://hindcaster.baish.net/rainfaller/'
const EA = 'https://environment.data.gov.uk/flood-monitoring'

async function getJson<T>(url: string, ms: number, signal?: AbortSignal): Promise<T> {
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), ms)
  const onAbort = () => stop.abort()
  signal?.addEventListener('abort', onAbort)
  try {
    const res = await fetch(url, { signal: stop.signal })
    if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`)
    return (await res.json()) as T
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

/** Hindcaster's copy first; this site's own copy if that fails. */
async function either<T>(name: string): Promise<T> {
  try {
    return await getJson<T>(HINDCASTER + name, 10_000)
  } catch {
    return getJson<T>(`/data/${name}`, 10_000)
  }
}

let lists: Promise<{ gauges: GaugeFile; outcodes: OutcodeFile }> | null = null
export function loadLists() {
  lists ??= Promise.all([either<GaugeFile>('gauges.json'), either<OutcodeFile>('outcodes.json')])
    .then(([gauges, outcodes]) => ({ gauges, outcodes }))
    .catch((e) => {
      lists = null
      throw e
    })
  return lists
}

type Item = { dateTime: string; value: unknown; measure?: string }

/** The waits between tries before giving up on a gauge: longer each time, as the Environment
 *  Agency's refusals come in spells (five tries in all, within the time allowed). */
export const WAITS_MS = [1_000, 2_000, 4_000, 6_000]
export const TRIES = WAITS_MS.length + 1

/** True for a failure worth asking again about: the Environment Agency turning the request away
 *  (a 5xx or 429), or a "network" failure, which is how a browser sees its refusals, as they come
 *  without the header that lets a page read them (found December 2nd 2026: about one request in
 *  three refused at times, quickly, and the refusal stored and handed out again for some seconds). */
export function worthRetry(e: unknown): boolean {
  if (e instanceof TypeError) return true
  const m = /^(\d{3}) from/.exec(e instanceof Error ? e.message : '')
  return !!m && (Number(m[1]) >= 500 || Number(m[1]) === 429)
}

/** Asks `ask(attempt)` until it answers, up to TRIES times, within `ms` in all. Each attempt asks a
 *  slightly different question (the caller varies `_limit`), so it isn't handed a stored refusal. */
export async function withRetries<T>(
  ask: (attempt: number, ms: number) => Promise<T>,
  ms: number,
  signal?: AbortSignal,
  wait: (ms: number) => Promise<void> = (w) => new Promise((r) => setTimeout(r, w)),
  now: () => number = Date.now,
): Promise<T> {
  const end = now() + ms
  for (let attempt = 0; ; attempt++) {
    try {
      return await ask(attempt, Math.max(1, end - now()))
    } catch (e) {
      const w = WAITS_MS[attempt]
      if (signal?.aborted || w === undefined || !worthRetry(e) || end - now() < w + 2_000) throw e
      await wait(w)
    }
  }
}

/** One gauge's readings since `since`: by its 15-minute series when known (usually under a
 *  second when the answer is shared, 2 to 13 seconds when it is fresh; given up after 20 seconds
 *  in all, fresh look 3.2), otherwise by its station (slower, so 30), choosing the series as
 *  Hindcaster does. A refused request is asked again (`withRetries`). */
export async function readings(g: Gauge, since: string, signal?: AbortSignal): Promise<{ t: number; v: unknown }[]> {
  const toReadings = (items: Item[]) => items.map((i) => ({ t: Date.parse(i.dateTime), v: i.value }))
  if (g.m) {
    const m = g.m
    const res = await withRetries(
      (a, ms) => getJson<{ items: Item[] }>(`${EA}/id/measures/${encodeURIComponent(m)}/readings?since=${since}&_sorted&_limit=${2000 + a}`, ms, signal),
      20_000,
      signal,
    )
    return toReadings(res.items)
  }
  const res = await withRetries(
    (a, ms) => getJson<{ items: Item[] }>(`${EA}/id/stations/${encodeURIComponent(g.live)}/readings?since=${since}&_sorted&_limit=${10000 + a}`, ms, signal),
    30_000,
    signal,
  )
  const series = [...new Set(res.items.map((i) => String(i.measure ?? '')).filter((m) => /-15_min-mm$/.test(m)))].sort()
  const chosen = series.find((m) => /-t-15_min-mm$/.test(m)) ?? series[0]
  return toReadings(res.items.filter((i) => i.measure === chosen))
}
