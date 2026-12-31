# GeeTestingPlatform

[![Project Gee tests](https://github.com/Project-Gee-MH-Advocacy/GeeTestingPlatform/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/Project-Gee-MH-Advocacy/GeeTestingPlatform/actions/workflows/tests.yml)

Test how Project Gee handles questions, private details, citations and interrupted conversations.
The examples use fictional inputs and a simulated answer service. You can run them without
an AWS account, an API key or access to the private backend.

## Try a change

Fork this repository, clone your fork and open its directory. With Node.js 24, run the web checks immediately.

```sh
node web/run.cjs
```

Try adding a search phrase in [web/search.cjs](web/search.cjs). Run the same command again,
push your branch and open a pull request against `main`. Look under **Checks** for each suite.

## Run everything

Use Node.js 24 with npm and Python 3.12. Install the pinned dependencies and Chromium once.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm test
```

On Linux, use `npx playwright install --with-deps chromium` if you need browser system libraries.
Python uses only the standard library. Set `TEST_PYTHON` to your interpreter path if needed.
Installation uses the network. The tests use local files, an in-memory service and a temporary
loopback server. Allow Python to bind to 127.0.0.1 for the contract checks.

| Command | What it checks |
| --- | --- |
| `npm run test:web` | Question routing, search, consent, cancelled requests and corrupted source passages with a simulated browser |
| `npm run test:unit` | Seven Python tests for scoring, report integrity, missing results and output restrictions |
| `npm run test:contract` | 132 Chromium checks across two chat fixtures, including privacy, urgent requests, draft clearing and unsafe generated replies |
| `npm run test:guidance` | 420 multi-turn cases covering 1,140 replies, plus source integrity and session expiry |

The browser suites cover **552 cases**. The 1,140 replies are part of the 420 conversations.
The 60 emotional-support turns are deliberately ungraded for factual correctness.

## Run on GitHub

[Project Gee tests](https://github.com/Project-Gee-MH-Advocacy/GeeTestingPlatform/actions/workflows/tests.yml)
runs on branch pushes and pull requests. You can also enable Actions on your fork and use
**Actions → Project Gee tests → Run workflow** to choose a branch. A maintainer may need to
approve a fork's first run. Each job runs independently with read-only repository access.

Browser jobs save the two synthetic JSON reports for seven days. Download them from the run summary.
Locally, look in `reports/`. An exit code of `0` means all selected suites passed, `1` means a check
failed and `2` means a suite could not complete. A failure takes precedence over a blocked suite.

## Scope

These are versioned test fixtures. The `mac` fixture simulates a generator in Chromium on any supported
platform. No Apple device or live AI service is required. A passing run describes the checked-in
fixtures only. It does not test a deployed site, verify the correctness of legal advice or publish a release.

Read [CONTRIBUTING.md](CONTRIBUTING.md) to add a case or interpret a failure.
