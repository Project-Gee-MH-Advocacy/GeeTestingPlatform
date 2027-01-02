# Contributing tests

Start with one behaviour and a fictional example. Describe the expected result in your pull request.
If you are fixing a bug, show which check fails before your change and passes afterwards.

1. Fork the repository and create a branch.
2. Pick the smallest relevant suite below. Add a test, then run that suite locally.
3. Use `node run.cjs --list` to see requirements. [Check your setup](README.md#check-your-setup-first) with
   `node run.cjs --doctor`, or add suite names to check only those tools.
   Run `npm test` with Playwright Chromium or `GEE_USE_CHROME=1 npm test` with installed Chrome.
   Without a browser, run `node run.cjs --no-browser` with Bash and JDK 21 and record which checks remain open.
4. Open a pull request. Include the command you ran and any checks you could not run.

GitHub Actions is disabled. Run the [source finder check](modules/README.md) separately.
A push, pull request or merge queue entry provides no test result. Include local evidence for the reviewed commit.

## Where to add cases

- **Behaviour** — Java agent request and reply contracts
  - **Edit** — [agent](agent/)
  - **Quick run** — `npm run test:agent`
- **Behaviour** — Keyword search and direct links
  - **Edit** — [web/search.cjs](web/search.cjs)
  - **Quick run** — `node web/run.cjs`
- **Behaviour** — Routing, consent or source checks
  - **Edit** — [web](web/)
  - **Quick run** — `node web/run.cjs`
- **Behaviour** — Source finder controls and module integration
  - **Edit** — [modules](modules/README.md)
  - **Quick run** — `bash modules/check.sh` with sibling checkouts
- **Behaviour** — Privacy, urgency, clearing or output checks
  - **Edit** — [tests/contract.cjs](tests/contract.cjs)
  - **Quick run** — `node run.cjs contract`
- **Behaviour** — Follow-ups, interruptions and citations
  - **Edit** — [tests/guidance.cjs](tests/guidance.cjs)
  - **Quick run** — `node run.cjs guidance`
- **Behaviour** — Report validation and failure handling
  - **Edit** — [tests/TestGateway.java](tests/TestGateway.java)
  - **Quick run** — `node run.cjs unit`
- **Behaviour** — Access rules, form challenges or saved plans
  - **Edit** — [journeys](journeys/)
  - **Quick run** — `node run.cjs access forms advocacy`
- **Behaviour** — Browser interaction, consent and citations
  - **Edit** — [browser](browser/)
  - **Quick run** — `node run.cjs browser`
- **Behaviour** — Service contracts
  - **Edit** — [services](services/)
  - **Quick run** — `node run.cjs services`
- **Behaviour** — Telemetry and activity
  - **Edit** — [telemetry](telemetry/)
  - **Quick run** — `node run.cjs telemetry`
- **Behaviour** — Beta access, scorecards and monitoring
  - **Edit** — [beta](beta/)
  - **Quick run** — `node run.cjs beta`
- **Behaviour** — History, report filters and export privacy
  - **Edit** — [dashboard](dashboard/)
  - **Quick run** — `node run.cjs dashboard`

To add a suite, register its command and dependencies in [run.cjs](run.cjs), add the npm shortcut
and document the inputs and limitations. Check `node run.cjs --matrix` before pushing.
When enabled, GitHub reads that list to select suites and select JDK 21 and install Chromium as needed.

For a new browser case give it a stable ID. Contract cases are unique by mode and ID.
A shared case runs twice. Guided IDs use the topic, group and position. Append new examples
to preserve existing IDs. Update the expected counts in the test, [validator](tests/Gateway.java),
unit tests and README together when extending a suite. Keep the existing coverage and assertions.

## Fixture boundaries

- The browser adapter loads [mac.js](fixtures/mac.js) and [preset.js](fixtures/preset.js).
  The first uses [rules.json](fixtures/rules.json), synthetic guard functions and deterministic replies.
- [guided.js](fixtures/guided.js) is the assembled guidance fixture with synthetic references.
  [Web fixtures](web/fixtures/) exercise the public question and search logic with substitute destinations.
- Changes here affect these snapshots. To check a new application version, refresh only the relevant
  synthetic fixture, review its diff and rerun the suites. Keep behavioural changes and expected results easy to compare.
- Use made-up examples, `example.invalid` addresses and fictional numbers. Never paste a real
  conversation, patient record, account identifier, secret, production log or personal screenshot.
  Keep private source, live service calls, deployment jobs and credentials out of contributor workflows.

## Reading reports

A contract row has a mode, an ID and failure flags. For example, `echo` means a fictional marker
appeared on an observed surface. `local-POST` means a blocked input reached the loopback adapter.
A guidance row includes per-reply measurements. The four structural checks and the expected-answer
verdict are independent. `stale-context` means an interrupted topic affected a later response.

If Playwright is missing, run `npm ci --ignore-scripts`. For a browser that cannot start, check the launch error.
Run `npx playwright install chromium` for the locked Playwright version or use installed Chrome as above.
Fix the setup, then copy the printed `Rerun` command. If you switch browsers, adjust `GEE_USE_CHROME` too.

A blocked run exits with code 2. A failed check exits with code 1, even if a later launch is blocked.
Missing or incomplete results block verification. Report a failing case by ID and flag.
