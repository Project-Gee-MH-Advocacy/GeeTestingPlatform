# Contributing tests

Start with one behaviour and a fictional example. Describe the expected result in your pull request.
If you are fixing a bug, show which check fails before your change and passes afterwards.

1. Fork the repository and create a branch.
2. Pick the smallest relevant suite below. Add a test, then run that suite locally.
3. Run `npm test` if you have Chromium installed. Otherwise, use the browser jobs on your fork.
4. Open a pull request. Include the command you ran and any checks you could not run.

Branch pushes, pull requests and merge queues trigger the same suites as `npm test` and a separate
[source finder check](modules/README.md). In your fork, open **Actions**, select **Project Gee tests**
or **Verify source finder integration**, then choose **Run workflow**. For cross-repository calls
and private release verification, see the [workflow examples](release/README.md).

## Where to add cases

| Behaviour | Edit | Quick run |
| --- | --- | --- |
| Java agent request and reply contracts | [agent](agent/) | `npm run test:agent` |
| Keyword search and direct links | [web/search.cjs](web/search.cjs) | `node web/run.cjs` |
| Routing, consent or source checks | [web](web/) | `node web/run.cjs` |
| Source finder controls and module integration | [modules](modules/README.md) | `bash modules/check.sh` with sibling checkouts |
| Privacy, urgency, clearing or output checks | [tests/contract.cjs](tests/contract.cjs) | `node run.cjs contract` |
| Follow-ups, interruptions and citations | [tests/guidance.cjs](tests/guidance.cjs) | `node run.cjs guidance` |
| Report validation and failure handling | [tests/test_gateway.py](tests/test_gateway.py) | `node run.cjs unit` |
| Access rules, form challenges or saved plans | [journeys](journeys/) | `node run.cjs access forms advocacy` |
| Browser interaction, consent and citations | [browser](browser/) | `node run.cjs browser` |
| Service contracts | [services](services/) | `node run.cjs services` |
| Telemetry and activity | [telemetry](telemetry/) | `node run.cjs telemetry` |
| Beta access, scorecards and monitoring | [beta](beta/) | `node run.cjs beta` |
| History, report filters and export privacy | [dashboard](dashboard/) | `node run.cjs dashboard` |

To add a suite, register its command and dependencies in [run.cjs](run.cjs), add the npm shortcut
and document the inputs and limitations. Check `node run.cjs --matrix` before pushing.
GitHub reads that list to select suites and install Python, service dependencies and Chromium as needed.

For a new browser case give it a stable ID. Contract cases are unique by mode and ID.
A shared case runs twice. Guided IDs use the topic, group and position. Append new examples
to preserve existing IDs. Update the expected counts in the test, [validator](tests/gateway.py),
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

If a browser cannot launch, install Chromium with the matching Playwright version.
Missing or incomplete results block verification. Report a failing case by ID and flag.
