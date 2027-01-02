'use strict'

const { spawnSync } = require('node:child_process')

function probe(tool, ...args) {
  const result = spawnSync(tool, args, { encoding: 'utf8', timeout: 10000 })
  return result.status === 0 ? result.stdout + result.stderr : ''
}

// Check each required tool once. Do not forward local paths or command output.
module.exports = async function diagnose(suites, {
  node = process.versions.node, run = probe, launch = require('../browser/launch.cjs')
} = {}) {
  const messages = ['Setup only. No suites ran.']
  const blocked = new Set()
  const names = Object.keys(suites)
  const needed = tool => names.filter(name => suites[name][tool])
  function report(users, name, ok, hint) {
    messages.push(ok ? 'OK ' + name : 'BLOCKED ' + name + '. ' + hint)
    if (!ok) for (const user of users) blocked.add(user)
  }
  report(names, 'Node.js ' + node, Number(node.split('.')[0]) >= 24, 'Use Node.js 24.')
  if (needed('bash').length) {
    report(needed('bash'), 'Bash', !!run('bash', '--version'), 'Make bash available on PATH.')
  }
  if (needed('jdk').length) {
    const compiler = run('java', '--describe-module', 'jdk.compiler')
    report(needed('jdk'), 'JDK 21', /^jdk\.compiler@21(?:[.+-]|$)/m.test(compiler),
      'Use a full JDK 21 installation and check java --version.')
  }
  if (needed('javac').length) {
    report(needed('javac'), 'javac 21', /^javac 21(?:\.|$)/m.test(run('javac', '-version')),
      'Put the JDK 21 bin directory first on PATH.')
  }
  if (needed('openssl').length) {
    report(needed('openssl'), 'OpenSSL', !!run('openssl', 'version'), 'Make openssl available on PATH.')
  }
  const browserSuites = needed('chromium')
  if (browserSuites.length) {
    const browser = process.env.GEE_USE_CHROME === '1' ? 'Chrome' : 'Chromium'
    try {
      const instance = await launch({ timeout: 15000 })
      await instance.close()
      report(browserSuites, browser, true)
    } catch (error) {
      const known = launch.BrowserUnavailable && error instanceof launch.BrowserUnavailable
      report(browserSuites, browser, false, known ? error.message : 'Check Playwright and the selected browser.')
    }
  }
  return { messages, ready: names.filter(name => !blocked.has(name)), blocked: names.filter(name => blocked.has(name)) }
}
