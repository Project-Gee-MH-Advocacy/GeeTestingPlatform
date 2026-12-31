# Access, forms and advocacy

Use Node 24. Run `node run.cjs access` for the eleven state transition cases without installing anything.
After installing Playwright and Chromium, run `node run.cjs forms advocacy` for the two browser suites.

- [Access](flows.cjs) models invitations, access scopes, expiries, session revocation, record history,
  restoration and denials. Its [in-memory model](fixtures/model.cjs) is a test double. It stores only
  fictional values for the duration of a test and must never be used to authenticate anyone.
- [Forms](private_form.cjs) fills a local test form for four roles. A simulated origin returns the new-password
  and second-factor challenges. The test verifies the paths, role, cleared fields and browser storage.
- [Advocacy](advocacy.cjs) uses the same [guided fixture](../fixtures/guided.js) as the conversation tests.
  It exercises five journeys, six source cards, 243 distinct practice letters, encrypted plan lifecycle,
  stale references, cancellation, a full browser store and four viewport widths.

The release suite tests the actual handler, browser form and application in an authorized checkout.
The examples here must stay synthetic.
