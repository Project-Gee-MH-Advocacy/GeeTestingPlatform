'use strict'

// Executable specification for fictional inputs. No network, real users, persistent store or credentials.
const { randomUUID } = require('node:crypto')
const minute = 60_000
const roles = ['Medical Treatment Provider', 'Legal Counsel', 'Friend or Family Member']
const agreement = 'I am lawfully permitted to view the example.'
const error = status => ({ status })
const ok = (data = {}, session) => ({ status: 200, data, session })

exports.model = () => {
  const sessions = new Map(), invitations = new Map(), accounts = new Map()
  const audit = [], history = []
  const state = { persisted: [], checks: [], removed: false, request }
  accounts.set('admin', { password: 'temporary', owner: true })
  let failures = [], prompts = []
  const signIn = (email, now) => {
    const id = randomUUID()
    sessions.set(id, { email, start: now, seen: now })
    return ok({}, id)
  }

  function request({ path, body, signed, now, session }) {
    if (!signed) return error(403)
    const { email, password, role } = body
    if (path === '/login') {
      failures = failures.filter(t => now - t < minute)
      if (failures.length >= 7) return error(429)
      if (!accounts.has(email) || password !== accounts.get(email).password) {
        failures.push(now)
        return error(400)
      }
      failures = []
      return signIn(email, now)
    }
    if (path === '/challenge' || path === '/register') {
      const invite = invitations.get(email)
      if (!invite || invite.role !== role || invite.code !== body.code || now >= invite.expires) return error(400)
      const provider = role === roles[0], counsel = role === roles[1]
      if (path === '/challenge') return ok({ provider, counsel, agreement, questions: role === roles[2] ? prompts : null })
      if (!password || password.length < 15) return error(400)
      if (provider && (body.consent !== 'yes' || body.agreement !== agreement)) return error(400)
      if (counsel && (invite.lsbc !== body.lsbc || invite.year !== body.year)) return error(400)
      if (role === roles[2] && (body.answers?.length !== 10 ||
          body.answers.filter((v,i) => v.toLowerCase() === prompts[i].toLowerCase()).length < 8)) return error(400)
      invitations.delete(email)
      accounts.set(email, { password, role })
      state.persisted.push({ role, agreement: provider ? agreement : undefined })
      return signIn(email, now)
    }
    const active = sessions.get(session)
    if (active && (now - active.seen >= 15*minute || now - active.start >= 480*minute)) sessions.delete(session)
    if (path === '/session') return ok({ signedIn: sessions.has(session) })
    if (!sessions.has(session)) return error(401)
    if (path === '/logout') { sessions.delete(session); return ok({}, null) }
    if (path !== '/check') active.seen = now
    const user = accounts.get(active.email)
    const current = history.at(-1)
    const allowed = current && !state.removed && (user.owner || current.roles.includes(user.role))
    if (path === '/check') return ok()
    if (path === '/state' || path === '/documents') return ok({ u: { owner: +!!user.owner }, records: allowed ? [current] : [] })
    if (!user.owner && !['/file', '/history'].includes(path)) return error(403)
    if (path === '/answers') {
      prompts = body.answers.slice()
      state.checks = prompts.map((_, index) => ({ index }))
      return ok()
    }
    if (path === '/invite') {
      if (!roles.includes(role) || (role === roles[2] && prompts.length !== 10)) return error(400)
      const code = randomUUID()
      invitations.set(email, { ...body, code, expires: now + 1440*minute })
      return ok({ code })
    }
    if (path === '/revoke') {
      invitations.delete(email)
      accounts.delete(email)
      for (const [id, value] of sessions) if (value.email === email) sessions.delete(id)
      return ok()
    }
    if (path === '/audit') return ok(audit)
    if (path === '/save') {
      if (current && body.seq !== current.seq) return error(409)
      if (!['Personal Account', 'Legal Document'].includes(body.category) || body.roles.some(r => !roles.includes(r))) return error(400)
      if (!current) {
        const { name, bytes } = body.upload
        if (!bytes || /[\\/]/.test(name) || Buffer.byteLength(bytes,'base64') > 4*1024*1024) return error(400)
        state.stored = bytes
        audit.push('Upload file')
      }
      const { upload, filename, ...fields } = body
      const saved = { ...fields, id: current?.id ?? randomUUID(), seq: history.length,
        file: { name: filename ?? current?.file.name ?? upload.name } }
      history.push(saved)
      return ok(saved)
    }
    if (!current || current.id !== body.id || (!user.owner && !allowed)) return error(404)
    if (path === '/history') return ok(user.owner ? history : [current])
    if (body.seq !== current.seq) return error(404)
    if (path === '/file') {
      if (state.removed) return error(400)
      audit.push('Download file')
      return ok({ ...current.file, bytes: state.stored })
    }
    if (path === '/remove' || path === '/restore') {
      const deleting = path === '/remove'
      if (deleting === state.removed) return error(400)
      state.removed = deleting
      history.push({ ...current, seq: history.length })
      audit.push(deleting ? 'Delete file' : 'Restore file')
      return ok()
    }
    return error(404)
  }
  return state
}
