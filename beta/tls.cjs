'use strict'

const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { once } = require('node:events')
const fs = require('node:fs')
const https = require('node:https')
const os = require('node:os')
const path = require('node:path')
const { origin, cookieFlags, round } = require('./model.cjs')

module.exports = async function tls() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gee-tls-'))
  const host = new URL(origin).hostname
  let server
  try {
    fs.writeFileSync(path.join(dir, 'local.cnf'), '[req]\ndistinguished_name=dn\nx509_extensions=ext\n[dn]\n[ext]\nsubjectAltName=DNS:' + host + '\n')
    execFileSync('openssl', ['req', '-new', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
      '-config', 'local.cnf', '-subj', '/CN=' + host, '-keyout', 'key.pem', '-out', 'cert.pem'],
      { cwd: dir, stdio: 'ignore' })
    const cert = fs.readFileSync(path.join(dir, 'cert.pem'))
    const r = round()
    r.open()
    const code = r.issue()
    // A single-purpose loopback responder returns only synthetic status and headers.
    server = https.createServer({ key: fs.readFileSync(path.join(dir, 'key.pem')), cert }, (req, res) => {
      if (req.headers.host !== host) res.writeHead(400)
      else if (req.method !== 'POST' || req.url !== '/enter' || !r.enter(code, true, req.headers.origin || ''))
        res.writeHead(403)
      else res.writeHead(303, { Location: '/landing', 'Set-Cookie': 'test=entered; ' + cookieFlags,
        'Strict-Transport-Security': 'max-age=60' })
      res.end()
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const post = hostname => new Promise((resolve, reject) => {
      const req = https.request({ host: '127.0.0.1', port: server.address().port, agent: false,
        servername: host, ca: cert, method: 'POST', path: '/enter', headers: { Host: hostname, Origin: origin } },
      response => {
        response.resume()
        resolve(response)
      })
      req.on('error', reject)
      req.end()
    })
    assert.equal((await post('other.invalid')).statusCode, 400)
    const response = await post(host)
    assert.equal(response.statusCode, 303)
    assert.match(response.headers['set-cookie'][0], /HttpOnly; Secure; SameSite=Strict/)
    assert(response.headers['strict-transport-security'])
    assert.equal((await post(host)).statusCode, 403)
  } finally {
    server?.close()
    fs.rmSync(dir, { recursive: true, force: true })
  }
}
