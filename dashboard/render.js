'use strict'

// Only the numeric observations and validated case manifest enter this preview.
function mount(data) {
  const el = id => document.getElementById(id)
  const unit = (value, suffix) => value == null ? '—' : value + suffix
  function details(heading, contents) {
    const item = document.createElement('details')
    const summary = document.createElement('summary')
    summary.textContent = heading
    item.append(summary, document.createTextNode(contents))
    return item
  }

  for (const build of data.builds) el('build').add(new Option('#' + build.number, build.number))
  let report, filtered, offset
  function selectBuild() {
    const build = data.builds.find(b => String(b.number) === el('build').value)
    const status = flags => !flags ? 'Missing' : flags.length ? 'Failed' : 'Passed'
    const cases = data.contract.map(id => ({
      id, suite: id.split('/')[0], result: status(build.contract?.[id] || (build.contract && [])),
      flags: build.contract?.[id] || [], answers: []
    }))
    const ungraded = new Set(build.ungraded)
    let index = 0
    for (const [id, count] of Object.entries(data.guided)) {
      const flags = build.guided?.[id] || (build.guided && [])
      const answers = []
      if (build.ms) {
        for (let i = 0; i < count; i++, index++) {
          answers.push({ ms: build.ms[index], checks: Number(build.checks[index]), ungraded: ungraded.has(index) })
        }
      }
      cases.push({ id, suite: 'guided', result: status(flags), flags: flags || [], answers })
    }
    const count = result => cases.filter(c => c.result === result).length
    const sorted = cases.flatMap(c => c.answers.map(a => a.ms)).sort((a, b) => a - b)
    const summary = {
      passed: count('Passed'), failed: count('Failed'), missing: count('Missing'),
      p95: sorted[Math.ceil(sorted.length * .95) - 1] ?? null, ungraded: build.ungraded?.length ?? null
    }
    report = { number: build.number, summary, cases }
    el('metrics').textContent = summary.passed + ' passed · ' + summary.failed + ' failed · ' +
      summary.missing + ' missing · p95 ' + unit(summary.p95, ' ms') + ' · ungraded ' + unit(summary.ungraded, '')
    filter()
  }
  function filter() {
    offset = 0
    const query = el('query').value.trim().toLowerCase()
    const suite = el('suite').value
    filtered = report.cases.filter(c => (!suite || suite === c.suite) && c.id.includes(query))
    page()
  }
  function page() {
    const rows = filtered.slice(offset, offset + 10)
    el('count').textContent = rows.length ? (offset + 1) + '–' + (offset + rows.length) + ' of ' + filtered.length : 'No matches'
    el('cases').replaceChildren(...rows.map(c => details(c.id + ' · ' + c.result,
      c.flags.join(', ') || c.answers.map(a => unit(a.ms, ' ms')).join(', ') || 'No reply measurements')))
    el('csv').disabled = !rows.length
    el('previous').disabled = !offset
    el('next').disabled = offset + 10 >= filtered.length
  }
  el('build').onchange = selectBuild
  el('suite').onchange = el('query').oninput = filter
  el('clear').onclick = () => {
    el('suite').value = el('query').value = ''
    filter()
  }
  el('previous').onclick = () => { offset -= 10; page() }
  el('next').onclick = () => { offset += 10; page() }

  function download(name, contents) {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([contents]))
    link.download = name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  el('csv').onclick = () => download('cases.csv', ['id,result', ...filtered.map(c => c.id + ',' + c.result)].join('\n'))
  el('json').onclick = () => download('report.json', JSON.stringify(report))

  function activity() {
    const { loads, paint, rows, incomplete, hints } = data.traffic
    const period = el('period').value
    el('trends').textContent = 'Loads ' + loads[period] + ' · First paint ' + unit(paint[period], ' ms')
    el('state').textContent = incomplete ? 'Incomplete data' : 'Complete'
    const results = []
    for (const [i, row] of rows.entries()) {
      const [source, tool] = hints[i]
      if (el('source').value && Number(el('source').value) !== source) continue
      if (el('tools').checked && !tool) continue
      const origin = { 2: 'Same origin', 4: 'External' }[source] || 'Unknown'
      results.push(details(origin + (tool === 1 ? ' · Headless browser' : ''),
        'HTTP ' + unit(row[4], '') + ' · ' + unit(row[5], ' ms') + ' · ' + unit(row[6], ' B')))
    }
    el('guests').replaceChildren(...(results.length ? results : ['No matching visits']))
  }
  el('source').onchange = el('tools').onchange = el('period').onchange = activity
  selectBuild()
  activity()
}
