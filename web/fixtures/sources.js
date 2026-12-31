// Frozen browser fixture for offline checks. All destinations and phone numbers are fictional.
// Index only the visible title and curated terms. No URLs, files or analytics are read.
function sources() {
  const root = document.querySelector('.knowledge')
  if (!root || root.dataset.sourceReady) return
  const get = selector => root.querySelector(selector)
  const field = get('#search'), bar = get('.filters'), note = get('.source-count')
  const reset = get('#clear-search'), empty = get('#no-matches')
  const topics = {all:'All', forms:'Forms', rights:'My rights', hearing:'Review hearing', support:'Find help'}
  const skip = new Set(('a about again am an and are as ask asked asking at be been being but by can cannot cant ' +
    'could couldnt did didnt do does doesnt dont find for from get getting give go have how i id if im in is it its ' +
    'let like me my need of on or our please said should that the they this to us want was we what when where ' +
    'which who why will with would you your under bc british columbia').split(' '))
  const words = {
    attorneys:'lawyer', attorney:'lawyer', barrister:'lawyer', solicitors:'lawyer', solicitor:'lawyer',
    forms:'form', hearings:'hearing', requests:'request', opinions:'opinion', another:'second',
    advisors:'advisor', adviser:'advisor', advisers:'advisor', advocates:'advocate',
    advocacy:'advocate', meetings:'meeting', booking:'book', booked:'book', panels:'panel',
    medications:'medication', medicines:'medication', medicine:'medication', meds:'medication',
    understanding:'understand', understood:'understand', explained:'explain', explanation:'explain',
    explaining:'explain', sections:'section', laws:'law', discharged:'discharge', appeals:'appeal',
    detained:'detention', detain:'detention', doctors:'doctor', hospitalised:'hospital', hospitalized:'hospital',
    instructions:'step', applying:'apply', signed:'sign', signing:'sign', information:'info'
  }
  const terms = text => text.normalize('NFKC').toLowerCase()
    .replace(/[’‘']/g,'').replace(/\bb\.c\./g,'bc')
    .replace(/\b2nd\b/g,'second').replace(/\bsec\.?(?=\s*\d)/g,'section ')
    .replace(/§/g,' section ').replace(/\bs\.?\s*(?=\d)/g,'section ')
    .replace(/\b(forms?|sections?)\s*#?\s*\(\s*(\d+(?:\.\d+)?)\s*\)/g,'$1 $2')
    .replace(/\b(form|section)\s*(?=\d)/g,'$1 ')
    .replace(/\(\s*\d+(?:\.\d+)?\s*\)/g,' ')
    .match(/[a-z]+|\d+(?:\.\d+)?/g) || []
  const normalize = text => terms(text).filter(w => !skip.has(w)).map(w => Object.hasOwn(words, w) ? words[w] : w)
  const rows = Array.from(root.querySelectorAll('#results li'), el => {
    const {key, tags, keywords, form, section} = el.dataset
    const heading = el.querySelector('h2').textContent
    const source = section ? 'mental health act mha law section' : form ? 'form pdf' : key === 'meeting' ? 'iras' : ''
    const vocabulary = new Set(normalize([heading, keywords, source].join(' ')))
    return {el,key,form,section,vocabulary,tags:tags.split(' ')}
  })
  let topic = 'all', pin = '', fromLink = false
  function filter() {
    const query = normalize(field.value.slice(0, 250))
    // A qualifier belongs to its own numbers, including lists like “Forms 7 and 11”.
    const refs = []
    let family = ''
    for (const word of query) {
      if (word === 'form' || word === 'section') family = word
      if (/^\d/.test(word)) refs.push({family, number:word})
    }
    const askingWhy = query.length === 1 && query.includes('leave') && /\bwhy\b/i.test(field.value)
    const matches = rows.filter(row => {
      if (pin) return row.key === pin
      if (refs.length) return refs.some(({family,number}) =>
        (family ? row[family] : row.form || row.section) === number)
      if (askingWhy && row.key !== 'notice') return false
      if (query.length === 1 && query[0] === 'leave' && row.key === 'meeting') return false
      return query.every(term => row.vocabulary.has(term) ||
        (term.length >= 3 && [...row.vocabulary].some(word => word.startsWith(term))))
    })
    const visible = matches.filter(row => topic === 'all' || row.tags.includes(topic))
    rows.forEach(row => { row.el.hidden = !visible.includes(row) })
    for (const button of bar.children) {
      const tag = button.dataset.tag
      button.setAttribute('aria-pressed', String(tag === topic))
      const count = matches.filter(row => tag === 'all' || row.tags.includes(tag)).length
      button.textContent = topics[tag] + ' (' + count + ')'
    }
    const n = visible.length
    note.textContent = n === rows.length ? 'All ' + n + ' sources' : n ? n + ' of ' + rows.length + ' sources' : 'No matching sources'
    empty.hidden = n !== 0
    get('.source-help').hidden = n !== 0
    if (!n) empty.textContent = matches.length ? 'Try All to include other topics, or clear the search.' :
      'Try “second opinion”, “Form 7” or “legal help”. Your search stays here if you open Ask Gee.'
    reset.hidden = field.value === '' && topic === 'all' && !pin
  }
  function edited() {
    fromLink = false
    pin = ''
    window.dispatchEvent(new CustomEvent('gee:unpin'))
    filter()
  }
  for (const tag of Object.keys(topics)) {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.tag = tag
    button.setAttribute('aria-controls','results')
    button.onclick = () => { topic = tag; edited() }
    bar.append(button)
  }
  reset.onclick = () => {
    field.value = ''
    topic = 'all'
    edited()
    field.focus()
  }
  field.oninput = () => {
    if (fromLink) topic = 'all'
    edited()
  }
  window.filterSourcesByHash = hash => {
    const key = String(hash || '').split('#').pop()
    const item = rows.find(row => row.key === key)
    topic = Object.hasOwn(topics,key) ? key : 'all'
    fromLink = !!item || topic !== 'all'
    pin = item ? key : ''
    const labels = {meeting:'Book a meeting', clas:'CLAS'}
    field.value = !item ? '' : item.form ? 'Form ' + item.form : item.section ? 'Section ' + item.section : labels[key] || ''
    filter()
  }
  get('.find').hidden = false
  get('.result-bar').hidden = false
  root.dataset.sourceReady = 'true'
  window.filterSourcesByHash(window.location.hash)
}
