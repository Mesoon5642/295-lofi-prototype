// Runs async work one at a time per key (e.g. one round), so two requests can't read
// the same round and both write. In-process only, so anything that must hold across
// API processes is also enforced in MongoDB: starting a round relies on the
// one-in-progress-round-per-game unique index (models/Round.js). Round actions still
// rely on this lock alone; running more than one API process would need a
// database-level check there too (e.g. a revision field on each round).
const tails = new Map()

export function withLock(key, task) {
  const previous = tails.get(key) ?? Promise.resolve()
  const result = previous.then(task)
  const tail = result.catch(() => {})
  tails.set(key, tail)
  tail.then(() => {
    if (tails.get(key) === tail) tails.delete(key)
  })
  return result
}
