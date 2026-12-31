// Browser-only test fixture. Requests are intercepted by Playwright on preview.invalid.
export function mountPrivateForm(root, role, complete) {
  const form = document.createElement('form')
  root.replaceChildren(form)
  function show(challenge, key) {
    form.replaceChildren()
    if (key) {
      const label = document.createElement('code')
      label.textContent = key
      form.append(label)
    }
    const input = (name, type, autocomplete) => {
      const field = document.createElement('input')
      Object.assign(field, { name, type, autocomplete, required: true })
      form.append(field)
      return field
    }
    if (!challenge) {
      input('username','text','username')
      input('password','password','current-password')
    } else if (challenge === 'NEW_PASSWORD_REQUIRED') {
      input('value','password','new-password').minLength = 15
    } else if (challenge === 'MFA_SETUP') {
      input('value','text','one-time-code').pattern = '[0-9]{6}'
    } else throw new Error('Unknown challenge')
    const button = document.createElement('button')
    button.textContent = 'Continue'
    form.append(button)
    form.onsubmit = async event => {
      event.preventDefault()
      button.disabled = true
      const body = new URLSearchParams(new FormData(form))
      form.reset()
      if (!challenge && role !== 'admin') body.set('role',role)
      const uri = challenge ? '/challenge' : role === 'admin' ? '/admin' : '/sign-in'
      const result = await fetch(uri, { method: 'POST', body, redirect: 'error', cache: 'no-store' })
      const data = await result.json()
      if (data.signedIn === true) {
        root.replaceChildren()
        complete()
      } else show(data.challenge, data.setupKey)
    }
  }
  show()
}
