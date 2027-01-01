# Access, forms and advocacy

[GeeTestingPlatform](../README.md) · [Local setup](../README.md#run-the-13-contributor-suites) · [Technical documentation](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation/blob/main/documentation/examples/GeeTestingPlatform.md)

Use Node.js 24. Run `node run.cjs access` for the eleven state transition cases without installing anything.
After installing Playwright and Chromium, run `node run.cjs forms advocacy` for the two browser suites.

- [Access](flows.cjs) models invitations, access scopes, expiries, session revocation, record history,
  restoration and denials. Its [in-memory model](fixtures/model.cjs) is a test double. It stores only
  fictional values for the duration of a test and must never be used to authenticate anyone.
- [Forms](private_form.cjs) fills a local test form for four roles. A simulated origin returns the new-password
  and second-factor challenges. The test verifies the paths, role, cleared fields and browser storage.
- [Advocacy](advocacy.cjs) uses the same [guided fixture](../fixtures/guided.js) as the conversation tests.
  It exercises five journeys, six source cards, 243 distinct practice letters, encrypted plan lifecycle,
  stale references, cancellation and a full browser store. At four viewport widths it opens a hearing
  citation, checks for horizontal overflow and closes the panel with Escape. It closes the tab and opens
  a fresh one in the same browser context to check that a locked plan survives, that unlocking restores
  the date and choices, and that replacing the plan keeps deleted items out of the next session.
  Keyboard navigation and the browser clock exercise the 15-minute idle timeout, removal of the
  passphrase fields and unsaved items, and the eight-hour session limit. These checks use an intercepted
  test origin. They cannot verify a Mac launcher restart, native tools or live citations.

The release suite tests the actual handler, browser form and application in an authorized checkout.
The examples here must stay synthetic.
