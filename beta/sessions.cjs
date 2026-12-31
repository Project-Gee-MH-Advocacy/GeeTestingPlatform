'use strict'

const assert = require('node:assert/strict')
const { preview } = require('../browser/pages.cjs')
const { round, origin } = require('./model.cjs')

const join = `<form><input id="code" required><input id="consent" type="checkbox" required>
  <button>Join</button></form>
  <script>document.querySelector('form').onsubmit = async event => {
    event.preventDefault()
    if (await admit(document.querySelector('#code').value, document.querySelector('#consent').checked))
      location.replace('/landing')
  }</script>`

const landing = preview().replace('</main>', `
  <button id="exit">Leave</button>
  <form id="auth">
    <input id="nickname" required><input class="remember-name" type="checkbox">
    <button type="button" class="forget-name">Forget</button>
    <input name="rights" type="radio" value="yes" required><input name="waiver" type="checkbox" required>
    <button type="submit">Continue</button>
  </form>
  <button id="logout" hidden>Sign out</button>
  <script>
    const form = document.querySelector('#auth'), logout = document.querySelector('#logout')
    form.onsubmit = event => {event.preventDefault(); form.hidden = true; logout.hidden = false}
    logout.onclick = () => {form.reset(); form.hidden = false; logout.hidden = true}
    document.querySelector('#exit').onclick = () => leave()
  </script>
  </main>`)

async function participant(browser, r, code, width, errors) {
  const p = await browser.newPage({ serviceWorkers: 'block', viewport: { width, height: 850 } })
  p.setDefaultTimeout(7000)
  p.on('pageerror', e => errors.push(e.message))
  await p.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin) {
      errors.push('external request')
      return route.abort()
    }
    const html = body => route.fulfill({ contentType: 'text/html', body })
    if (url.pathname === '/') return html(join)
    if (url.pathname === '/finished') return html('Finished')
    const status = r.get(code, url.pathname)
    if (status === 200 && url.pathname === '/landing') return html(landing)
    return route.fulfill({ status, body: '' })
  })
  await p.exposeFunction('admit', async (input, consent) => {
    if (input !== code || !r.enter(code, consent, origin, () => {
      p.goto(origin + '/finished').catch(e => errors.push(e.message))
    })) return false
    await p.context().addCookies([{ name: 'test', value: code, url: origin + '/',
      secure: true, httpOnly: true, sameSite: 'Strict' }])
    return true
  })
  await p.exposeFunction('leave', async () => {
    await p.context().clearCookies()
    r.revoke(code)
  })
  await p.goto(origin)
  await p.fill('#code', code)
  assert.equal(await p.isChecked('#consent'), false)
  await p.click('button')
  assert.equal(p.url(), origin + '/')
  await p.check('#consent')
  await p.click('button')
  await p.waitForSelector('#exit')
  assert.equal(p.url(), origin + '/landing')
  const [cookie] = await p.context().cookies()
  assert(cookie.httpOnly && cookie.secure && cookie.sameSite === 'Strict')
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  return p
}

async function access(browser) {
  const r = round(), errors = []
  for (const url of ['/landing', '/rights', '/access']) assert.equal(r.get('', url), 403)
  r.open()
  const ticket = r.issue()
  assert(!r.enter(ticket, false))
  assert(!r.enter(ticket, true, 'https://other.invalid'))
  assert(r.enter(ticket))
  assert.equal(r.get(ticket, '/landing'), 200)
  assert.equal(r.get(ticket, '/admin'), 404)
  r.advance(1200001)
  assert.equal(r.get(ticket, '/landing'), 403)
  const code = r.issue()
  const p = await participant(browser, r, code, 390, errors)
  const other = await participant(browser, r, r.issue(), 1440, errors)
  await p.click('.gee-launch')
  await p.fill('.gp-compose textarea', 'I have trouble breathing')
  await p.click('.gp-send')
  assert.match(await p.innerText('.gp-log'), /call button/)
  await p.click('.gp-close')
  await p.fill('#nickname', 'Cedar')
  await p.check('[name=rights]')
  await p.check('[name=waiver]')
  await p.click('#auth button[type=submit]')
  await p.waitForSelector('#logout')
  assert.equal(await p.evaluate(() => localStorage.length), 0)
  await p.click('#logout')
  await p.waitForSelector('#nickname')
  assert.equal(await p.evaluate(async () => (await fetch('/rights')).status), 403)
  r.revoke(code)
  await p.waitForURL(origin + '/finished')
  assert.equal(await other.evaluate(async () => (await fetch('/access')).status), 200)
  const [previous] = await other.context().cookies()
  await other.click('#exit')
  await other.waitForURL(origin + '/finished')
  assert.equal(r.get(previous.value, '/access'), 403)
  assert.equal((await other.context().cookies()).length, 0)
  const last = []
  for (const width of [320, 768]) last.push(await participant(browser, r, r.issue(), width, errors))
  assert.equal(r.issue(), null)
  r.stop()
  await Promise.all(last.map(page => page.waitForURL(origin + '/finished')))
  assert.deepEqual(errors, [])
}

async function operator(browser) {
  let r = round()
  const errors = []
  const p = await browser.newPage()
  p.setDefaultTimeout(5000)
  await p.exposeFunction('control', (action, code) => {
    if (action === 'reset') r = round()
    else if (action === 'revoke') r.revoke(code)
    else if (['open', 'issue', 'stop'].includes(action)) return r[action]()
    return null
  })
  await p.setContent(`<button id="open">Open</button><button id="issue">Issue</button>
    <code></code><button id="revoke">Revoke</button><button id="stop">Stop</button>
    <button id="reset">Reset</button><output></output>
    <script>
      const code = document.querySelector('code'), result = document.querySelector('output')
      document.querySelectorAll('button').forEach(btn => btn.onclick = async () => {
        if (btn.id === 'stop' && !confirm('End the round?')) return
        code.textContent = await control(btn.id, code.textContent) || ''
        result.textContent = btn.id
      })
    </script>`)
  const act = async id => {
    await p.click('#' + id)
    await p.waitForFunction(id => document.querySelector('output').textContent === id, id)
    return p.textContent('code')
  }
  await act('open')
  const revoked = await act('issue')
  assert.equal(revoked.length, 32)
  assert.equal(await act('revoke'), '')
  assert(!r.enter(revoked))
  const trial = await participant(browser, r, await act('issue'), 390, errors)
  assert.equal(r.used, 1)
  p.once('dialog', dialog => dialog.accept())
  await act('stop')
  await trial.waitForURL(origin + '/finished')
  await act('reset')
  await act('open')
  assert.equal(r.used, 0)
  assert.deepEqual(errors, [])
}

module.exports = { access, operator }
