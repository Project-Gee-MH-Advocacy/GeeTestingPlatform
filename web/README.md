# Offline web tests

Run `node web/run.cjs` from the repository root with Node 24. The four test groups use Node’s built-in test runner. No package install, browser, cloud account or API key is needed.

| File | What to change |
| --- | --- |
| `routing.cjs` | Add fictional questions and expected heading patterns. Keep follow-ups with the question they refer to. |
| `search.cjs` | Add a query and its expected first result, or assert an exact list for compound searches. |
| `consent.cjs` | Simulate a reply and check the preview, request codes, visible answer or fallback. |
| `evidence.cjs` | Change one source value in memory. Confirm the original passes and the changed reply is withheld. |

The checks exercise a frozen snapshot of the browser logic against an in-memory document. They cover local behaviour only. Layout, accessibility on devices, the live website, the backend and the accuracy of guidance require separate review.

## Fixture boundaries

The scripts in `fixtures/` adapt the browser’s question router, search, evidence checks and optional answer flow. The search records contain just headings and index fields. The concept catalogue contains the topics used by the simulated service and a subset of form and section entries. Its numeric positions are part of the test protocol. The source destinations use `example.invalid` and the phone numbers are fictional.

Keep test inputs fictional. When refreshing fixtures, preserve the separation between prepared content and its expected references. Include a regression case for changed behaviour. Never copy a full page, private record, backend code, live endpoint or credential into a fixture.
