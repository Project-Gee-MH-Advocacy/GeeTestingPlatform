'use strict'

// Test double only. The codes are predictable counters with no authority outside one test.
const origin = 'https://beta.example.invalid'
const cookieFlags = 'Path=/; HttpOnly; Secure; SameSite=Strict'
function round(counter = { used: 0, serial: 0 }) {
  const pending = new Map()
  const admitted = new Map()
  let state = 'closed'
  let now = 0
  function revoke(code) {
    pending.delete(code)
    const session = admitted.get(code)
    if (session) {
      admitted.delete(code)
      session.close()
    }
  }
  function stop() {
    state = 'stopped'
    pending.clear()
    for (const code of admitted.keys()) revoke(code)
  }
  return {
    get used() { return counter.used },
    open() {
      if (state !== 'closed') throw new Error('Round unavailable')
      state = 'open'
    },
    issue() {
      if (state !== 'open' || counter.used >= 5) return null
      const code = String(++counter.serial).padStart(32, '0')
      pending.set(code, now + 300000)
      return code
    },
    enter(code, consent = true, from = origin, close = () => {}) {
      if (from !== origin || !consent || !(pending.get(code) > now) || counter.used >= 5) return false
      pending.delete(code)
      counter.used++
      admitted.set(code, { until: now + 1200000, close })
      return true
    },
    get(code, route) {
      if (!['/landing', '/rights', '/access'].includes(route)) return 404
      return admitted.has(code) && route !== '/rights' ? 200 : 403
    },
    advance(ms) {
      now += ms
      for (const [code, { until }] of admitted) if (now >= until) revoke(code)
    },
    revoke, stop,
    restart() { stop(); return round(counter) }
  }
}
module.exports = { round, origin, cookieFlags }
