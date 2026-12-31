'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const read = file => fs.readFileSync(path.resolve(__dirname, file), 'utf8')
const asset = file => read('fixtures/' + file)
const shared = file => read('../web/fixtures/' + file)

// Site shells contain only the elements the public chat and search scripts need.
function shell(body, ...scripts) {
  const script = scripts.join('\n;\n')
  assert.doesNotMatch(script, /<\/script/i)
  return `<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      * { box-sizing:border-box; max-width:100%; overflow-wrap:anywhere }
      body { margin:0; padding:12px }
      dialog { position:static; margin:auto; padding:8px; width:100% }
      .chat-stream { height:52vh; overflow:auto; padding:8px }
      .gp-scroll { height:55vh; overflow:auto }
      label,select,textarea { display:block }
      button,select,input { min-height:32px; font-size:inherit; white-space:normal }
      blockquote { margin-inline:8px }
      li { margin-block:8px }
    </style><body>${body}<script>${script}</script></body></html>`
}

// A single fault changes either the proposed reply or its independent evidence.
function change(text, fault) {
  if (!fault) return text
  const [before, after] = fault
  assert.ok(text.includes(before), 'Missing mutation target ' + before)
  return text.replaceAll(before, after)
}

function checker(fault) {
  const records = change(shared('evidence.json'), fault)
  return 'const fixture={ evidence:' + records + ' };\n' + shared('check-evidence.js')
}

function preview(fault) {
  return shell('<main><button class="gee-launch">Open preview</button></main>',
    checker(fault), asset('preview.js'))
}

function guide(fault) {
  const mutateRenderer = fault && (fault[2] === 3 || fault[0].startsWith('link.href='))
  return shell(`<dialog open>
    <div class="chat-tools"><button class="erase">Clear chat</button></div>
    <div class="chat-stream">
      <p class="about-chat"></p>
      <div class="chat-log" role="log"></div>
      <div class="chat-prompts"></div>
    </div>
    <span class="draft-status"></span><textarea aria-label="Ask a question"></textarea>
    <button class="send-question">Send</button><p class="ask-hint"></p>
  </dialog>`,
    checker(mutateRenderer ? null : fault),
    'fixture.catalog=' + shared('catalog.json') + ';fixture.reviewed=' + asset('reviewed.json'),
    asset('bridge.js'), asset('report.js'),
    change(asset('ask.js'), mutateRenderer ? fault : null),
    "startQuestions(document.querySelector('dialog'), countAnswer, () => {})")
}

function searchPage() {
  return shell(`<main class="knowledge">
    <div class="find" hidden><input id="search" aria-label="Search"><button id="clear-search">Clear</button></div>
    <div class="result-bar" hidden><div class="filters"></div><p class="source-count"></p></div>
    <p id="no-matches"></p><p class="source-help"></p><ul id="results"></ul>
  </main>`, shared('sources.js'), `
    for (const row of ${shared('sources.json')}) {
      const item = document.createElement('li')
      Object.assign(item.dataset, row.dataset)
      const heading = document.createElement('h2')
      heading.textContent = row.title
      item.append(heading)
      document.querySelector('#results').append(item)
    }
    sources()`)
}
module.exports = { preview, guide, searchPage }
