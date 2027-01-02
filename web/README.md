# Offline web tests

[GeeTestingPlatform](../README.md) · [Local setup](../README.md#run-the-13-contributor-suites) · [Technical documentation](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation/blob/main/documentation/examples/GeeTestingPlatform.md)

Run `node web/run.cjs` from the repository root with Node.js 24. The four test groups use Node’s built-in test runner. No package install, browser, cloud account or API key is needed.

- **File** — `routing.cjs`
  - **What to change** — Add fictional questions and expected heading patterns. Keep follow-ups with the question they refer to.
- **File** — `search.cjs`
  - **What to change** — Add a query and its expected first result, or assert an exact list for compound searches.
- **File** — `consent.cjs`
  - **What to change** — Simulate a reply and check the selection, request codes, visible answer or fallback.
- **File** — `evidence.cjs`
  - **What to change** — Change one source value in memory. Confirm the original passes and the changed reply is withheld. When `evidence.json` gains a passage, add a topic that relies on it to the `topics` table.

The checks exercise a frozen snapshot of the browser logic against an in-memory document. They cover local behaviour only. Layout, accessibility on devices, the live website, the backend and the accuracy of guidance require separate review.

## MHRB hearing example

`consent.cjs` asks “How do I request an MHRB hearing?” The fixture recognises the Mental Health Review Board (MHRB) acronym. An unknown word or an identifier still triggers the privacy response.

The test checks that Form 7 is available locally, including when AI is offline. Reviewing the selection sends no question. After confirmation, the simulated service receives only the approved codes. A failed evidence check or a timeout leaves Form 7 and **Find an advocate** available. A timeout triggers no automatic retry. Clearing the conversation discards a late reply.

The harness checks numeric reports for the local and optional replies. It does not send metrics to AWS.

## Replay the documented answer

The [README replay](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation/blob/main/README.md#replay-a-failed-answer)
uses the public browser harness to check a cited reply, missing proof, a repeated citation and a late reply
after clearing. Use the test revision named there. That older fixture has no confidence grade.

## Fixture boundaries

The scripts in `fixtures/` adapt the browser’s question router, search, evidence checks and optional answer flow. The search records contain just headings and index fields. The concept catalogue contains the topics used by the simulated service and a subset of form and section entries. Its numeric positions are part of the test protocol. The source destinations use `example.invalid` and the phone numbers are fictional.

Keep test inputs fictional. When refreshing fixtures, preserve the separation between prepared content and its expected references. Include a regression case for changed behaviour. Never copy a full page, private record, backend code, live endpoint or credential into a fixture.
