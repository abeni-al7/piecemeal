// Puts the strips in the order whose joins together are the most likely. This is the travelling salesman's problem with a way
// that need not close, so it is searched and not solved: joins are made from the best down, and then pieces of the row are
// moved about as long as that helps, from several starts.

/** What a person has said about joins: "a then b" at `a * n + b`. */
export interface Said {
  right: ReadonlySet<number>
  wrong: ReadonlySet<number>
}
export const NOTHING: Said = { right: new Set(), wrong: new Set() }

const RIGHT = 1e6

function withSaid(score: Float64Array, { right, wrong }: Said): Float64Array {
  const s = score.map((v) => (v === -Infinity ? -RIGHT : v))
  for (const k of wrong) s[k] = -RIGHT
  for (const k of right) s[k] = RIGHT
  return s
}

const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Joins from the best down, each strip having one neighbour on each side. */
function greedy(s: Float64Array, n: number): number[] {
  const pairs = Array.from(s.keys())
    .filter((k) => Math.floor(k / n) !== k % n)
    .sort((a, b) => s[b]! - s[a]!)
  const next = new Int32Array(n).fill(-1)
  const before = new Int32Array(n).fill(-1)
  const group = Array.from({ length: n }, (_, i) => i)
  const of = (i: number): number => (group[i] === i ? i : (group[i] = of(group[i]!)))
  for (const k of pairs) {
    const [a, b] = [Math.floor(k / n), k % n]
    if (next[a] !== -1 || before[b] !== -1 || of(a) === of(b)) continue
    next[a] = b
    before[b] = a
    group[of(a)] = of(b)
  }
  const out: number[] = []
  for (let i = before.indexOf(-1); i !== -1; i = next[i]!) out.push(i)
  return out
}

/** Moves stretches of the row to better places until no move helps. */
function improve(row: number[], s: Float64Array): number[] {
  const n = row.length
  const join = (a: number | undefined, b: number | undefined) => (a === undefined || b === undefined ? 0 : s[a * n + b]!)
  for (let moves = 0; moves < 4 * n; moves++) {
    let most = 1e-9
    let move: [number, number, number] | null = null
    for (let i = 0; i < n; i++)
      for (let j = i; j < n; j++) {
        if (j - i === n - 1) continue
        const out = join(row[i - 1], row[i]) + join(row[j], row[j + 1]) - join(row[i - 1], row[j + 1])
        for (let k = 0; k <= n; k++) {
          if (k >= i && k <= j + 1) continue
          const gain = join(row[k - 1], row[i]) + join(row[j], row[k]) - join(row[k - 1], row[k]) - out
          if (gain > most) {
            most = gain
            move = [i, j, k]
          }
        }
      }
    if (!move) break
    const [i, j, k] = move
    const part = row.slice(i, j + 1)
    const rest = [...row.slice(0, i), ...row.slice(j + 1)]
    const at = k > j ? k - part.length : k
    row = [...rest.slice(0, at), ...part, ...rest.slice(at)]
  }
  return row
}

const total = (row: number[], s: Float64Array) => row.reduce((sum, b, i) => (i ? sum + s[row[i - 1]! * row.length + b]! : 0), 0)

export interface Join {
  from: number
  to: number
  score: number
  /** How much the whole row would lose without this join. */
  margin: number
}

export interface Order {
  row: number[]
  joins: Join[]
}

export function order(score: Float64Array, n: number, said: Said = NOTHING, starts = 40): Order {
  const s = withSaid(score, said)
  if (n < 2) return { row: n ? [0] : [], joins: [] }
  const rnd = random(7)
  let row = improve(greedy(s, n), s)
  for (let k = 1; k < starts; k++) {
    // Cut the best row at three places, put the parts together in another order and try again.
    const cuts = Array.from({ length: 3 }, () => 1 + Math.floor(rnd() * (n - 1))).sort((a, b) => a - b) as [number, number, number]
    const parts = [row.slice(0, cuts[0]), row.slice(cuts[0], cuts[1]), row.slice(cuts[1], cuts[2]), row.slice(cuts[2])]
    const tried = improve([...parts[2]!, ...parts[1]!, ...parts[3]!, ...parts[0]!], s)
    if (total(tried, s) > total(row, s) + 1e-9) row = tried
  }
  // Without one of its joins the row is put together anew. Where that gives a better one, the search had missed it.
  for (;;) {
    const whole = total(row, s)
    let better: number[] | null = null
    const joins: Join[] = []
    for (let i = 1; i < n && !better; i++) {
      const [from, to] = [row[i - 1]!, row[i]!]
      const k = from * n + to
      const without = s.slice()
      without[k] = -RIGHT
      const next = [improve(row, without), improve(greedy(without, n), without)].reduce((a, b) => (total(a, without) >= total(b, without) ? a : b))
      if (total(next, s) > whole + 1e-6) better = next
      joins.push({ from, to, score: score[k]!, margin: said.right.has(k) ? Infinity : whole - total(next, without) })
    }
    if (!better) return { row, joins }
    row = better
  }
}
