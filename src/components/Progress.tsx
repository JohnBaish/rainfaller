import type { Row } from '../lib/nearby.ts'

// While a place's gauges are being asked (John, January 1st 2027): how many have been dealt with, and a tiny list of
// them, each ticked as its readings arrive or crossed if they can't be had. It sits where the summary goes, which takes
// its place once every gauge is in.
export function Progress({ shown }: { shown: Row[] }) {
  const mark = (r: Row) => (r.status === 'done' ? ['✓', 'readings in'] : r.status === 'failed' ? ['×', "couldn't be reached"] : ['·', 'waiting'])
  return (
    <div className="card roundup rf-progress">
      <p>{shown.filter((r) => r.status !== 'loading').length} of {shown.length} gauges so far</p>
      <ul>
        {shown.map((r) => (
          <li key={r.gauge.id} className={r.status === 'done' ? 'got' : undefined}>
            <span aria-hidden="true">{mark(r)[0]}</span> {r.gauge.name}<span className="rf-sr">, {mark(r)[1]}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
