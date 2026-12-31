# GeeTestingPlatform

Test how Project Gee handles questions, private details, citations and interrupted conversations.
The examples use fictional inputs and a simulated answer service. You can run them without
an AWS account, an API key or access to the private backend.

## Test the modular source finder

[Run the cross-repository checks](modules/README.md) with Node.js 24 and adjacent public checkouts.
GitHub runs this check alongside the 13 contributor suites. Locally, run it separately from `npm test`
because it needs four other public repositories.

```mermaid
flowchart TD
    accTitle: Test the assembled source finder
    accDescr: Browser checks consume the same pinned modules and compare the counter vocabulary with Java.
    A["Routing Logic"] --> C["Verify pinned module bytes"]
    B["Privacy safeguards"] --> C
    B --> D["Compare browser counters"]
    E["Java observation labels"] --> D
    C --> F["Build the source finder"]
    F --> G["Exercise the page controls"]
    D --> H{"All checks passed?"}
    G --> H
    H -->|No| I["Inspect the failing boundary"]
    H -->|Yes| J["Review the rendered page"]
```

## Try a change

Fork this repository, clone your fork and open its directory. With Node.js 24, run the web checks immediately.

```sh
node web/run.cjs
```

Try adding a search phrase in [web/search.cjs](web/search.cjs). Run the same command again,
push your branch and open a pull request against `main`. Look under **Checks** for the results.

## Run the 13 contributor suites

Use Node.js 24 with npm, Python 3.12, Bash, JDK 17 and the OpenSSL command line. Install the pinned dependencies and Chromium once.

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r services/requirements.txt
npm ci --ignore-scripts
npx playwright install chromium
npm test
```

On Linux, use `npx playwright install --with-deps chromium` if you need browser system libraries.
The service checks use Moto to simulate AWS. Set `TEST_PYTHON` to your interpreter path if needed.
Installation uses the network. The tests use local files, an in-memory service and a temporary
loopback server. Allow Python and Node.js to bind to 127.0.0.1 for contract and beta checks.

| Command | What it checks |
| --- | --- |
| `npm run test:agent` | [Java consumer contract](agent/README.md) for 17 synthetic requests, malformed responses and recovery |
| `npm run test:web` | Question routing, search, consent, cancelled requests and corrupted source passages with a simulated browser |
| `npm run test:unit` | Seven Python tests for scoring, report integrity, missing results and output restrictions |
| `npm run test:contract` | 132 Chromium checks across two chat fixtures, including privacy, urgent requests, draft clearing and unsafe generated replies |
| `npm run test:guidance` | 420 multi-turn cases covering 1,140 replies, plus source integrity and session expiry |
| `npm run test:access` | 11 permission, invitation, history and restore scenarios in a state model |
| `npm run test:forms` | Four sign-in roles and challenge flows with simulated responses |
| `npm run test:advocacy` | Five journeys, 243 practice letters, plan restoration, keyboard access and expiry |
| `npm run test:services` | 36 service contracts and five simulated operational exercises |
| `npm run test:telemetry` | 34 checks for metrics, report validation, privacy and activity |
| `npm run test:browser` | Browser interaction, source mutations, consent, safety and search |
| `npm run test:beta` | [Beta](beta/README.md) invitations, participant and operator flows, local TLS, scorecard and offline monitoring |
| `npm run test:dashboard` | [Dashboard](dashboard/README.md) filters, history, missing values and privacy of exported reports |

See [services](services/README.md), [telemetry](telemetry/README.md), [journeys](journeys/README.md) and [browser](browser/README.md)
for the fixture boundaries. The contract and guidance suites cover **552 cases**. The 1,140 replies are part of the 420 conversations.
The 60 emotional-support turns are deliberately ungraded for factual correctness.

## Run on GitHub

Branch pushes, pull requests, merge queues and the `project-gee-test` repository dispatch start both workflows.

| Workflow | Coverage |
| --- | --- |
| [Project Gee tests](https://github.com/Project-Gee-MH-Advocacy/GeeTestingPlatform/actions/workflows/tests.yml) | The same 13 suites as `npm test`. The inventory reads `node run.cjs --matrix` and starts one job per suite. |
| [Verify source finder integration](https://github.com/Project-Gee-MH-Advocacy/GeeTestingPlatform/actions/workflows/modules.yml) | Builds the frontend with pinned public dependencies and exercises the source finder. |

To run either workflow manually, select it under **Actions**, choose **Run workflow** and select a branch.
Enable Actions on your fork first. A maintainer may need to approve a fork's first pull request run.
Each job has read-only repository access. A failing suite leaves the other suites running.

The contract and guidance jobs save the two synthetic JSON reports for seven days. Download them from the run summary.
Locally, look in `reports/`. An exit code of `0` means all selected suites passed, `1` means a check
failed and `2` means a suite could not complete. A failure takes precedence over a blocked suite.

## Trigger checks from another repository

Use the [GitHub Actions examples](release/README.md) to call all public suites from another repository.
A private application repository can also run the complete release checks against its checkout
and the scheduled monitor against its published site. Those jobs require a configured private caller.

## Verify the Java agent contract

Run `bash agent/test.sh` with JDK 17. The [consumer contract](agent/README.md) checks a synthetic DEV response,
rejects leaked drafts and tests recovery. This repository tests the contract against deliberately incorrect adapters.
The private backend reruns the same checks against its packaged Java handler.

## Scope

These are versioned test fixtures. The `mac` fixture simulates a generator in Chromium on any supported
platform. No Apple device or live AI service is required. A passing run describes the checked-in
fixtures only. It does not test a deployed site, verify the correctness of legal advice or publish a release.

Read [CONTRIBUTING.md](CONTRIBUTING.md) to add a case or interpret a failure.
