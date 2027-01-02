# GeeTestingPlatform

[ProjectGee.com](https://projectgee.com/) · [How Gee works](https://projectgee.com/rights/how-it-works) · [Technical documentation](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation#readme) · [Acceptance cases](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation/blob/main/documentation/quality/acceptance-cases.md)

Test routing, consent, evidence and recovery with fictional inputs. Start with four offline browser
groups using Node.js 24. The 13 contributor suites use public fixtures and need no AWS account.
The source finder integration also uses two public repositories,
**GeeLargeLanguageModelPrompts** and **GeePrivacySafeguards**.

[Quick start](#try-a-change) · [Test the source finder](#test-the-modular-source-finder) ·
[All 13 suites](#run-the-13-contributor-suites) · [Paused workflows](#paused-github-workflows) ·
[Cross-repository checks](#cross-repository-checks) · [Java agent contract](#verify-the-java-agent-contract) ·
[Test scope](#scope)

See the detailed guides for the [source finder](modules/README.md) and [Java contract](agent/README.md).

> **Local verification** · Run `node web/run.cjs` first. Use `npm test` for the 13 suites and `bash modules/check.sh` for the separate integration.
>
> GitHub Actions is paused. Record the revision, commands and results in your review.
> Keep Actions disabled until the owner explicitly resumes it.

## Try a change

Fork this repository, clone your fork and open its directory. With Node.js 24, run the web checks immediately.

```sh
node web/run.cjs
```

Expect four passing groups. The [web guide](web/README.md) explains what the simulated browser covers.
To choose the next check, run `node run.cjs --help`. It lists each suite and its tools without starting any tests.
Try adding a search phrase in [web/search.cjs](web/search.cjs). Run the same command again,
push your branch and open a pull request against `main`. Include the local result in the pull request.

## Before merging into main

To see what a repository needs, start in GeeTestingPlatform with Node.js 24.
These commands work before installing packages or setting up sibling checkouts.
They run no tests and post no GitHub status.

~~~sh
node test/merge.mjs --help
node test/merge.mjs --list
node test/merge.mjs --plan GeeDeveloperTools
~~~

Use the exact name from `--list`. The preview shows each step in order,
with its working directory in brackets. For example, the portal plan ends
with its npm tests. To run the checks together,
set `JACOCO_LIB` to the folder containing `jacocoagent.jar` and `jacococli.jar`,
follow the setup below and run `node test/merge.mjs "$JACOCO_LIB" GeeDeveloperTools`.
Exit code 2 flags a usage or setup problem before tests start.

Run the [merge check](test/merge.mjs) on the reviewed commit in a clean, isolated
checkout. Use trusted test tooling. Review changed scripts and dependencies before
running them. A temporary home directory does not sandbox untrusted code.
Use Node.js 24, JDK 21, Git, Bash, jq and JaCoCo 0.8.16. Keep sibling repositories
under their GitHub names. The backend and business logic need the pinned history
in those clones. For frontend and testing changes install the locked dependencies
with `npm ci --ignore-scripts` and run `npx playwright install chromium`.
Set `GEE_USE_CHROME=1` to use installed Chrome instead.

~~~sh
npm run test:merge -- /path/to/jacoco/lib GeeFrontendWebApplication
~~~

The offline check runs each script's Java test, then requires 100% Java branches
and at least 90% lines in that repository. A repository without production Java
still runs its script tests. Frontend and testing changes also run the assembled
source finder in Chromium. Test changes exercise the check itself.
These checks run locally and leave deployment and merging separate.

For [GeeTechnicalDocumentation](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation),
the merge check also verifies local links, headings and generated diagrams.
It compares the three request diagrams with their generator in read-only mode.
Use `node test/merge.mjs --plan GeeTechnicalDocumentation` to see both commands.
The [standalone documentation checks](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation/blob/main/documentation/LOCAL_DEVELOPMENT.md#check-the-documentation)
include a separate XML syntax check with `xmllint`.

For `GeeAwsInfrastructureCDK`, run `npm ci --ignore-scripts` in that checkout
first. The merge check compiles TypeScript and tests the CDK templates.
For `GeeBackendService`, the offline website, DEV worker and DEV web release
tests run first. The [patient checks](#patient-checks) then run against the
same backend checkout. Install the browser dependencies in both test packages.

For [GeeDeveloperTools](https://github.com/Project-Gee-MH-Advocacy/GeeDeveloperTools),
install the locked dependencies in that checkout with `npm ci --ignore-scripts`.
Install Chromium or set `GEE_USE_CHROME=1` as above. Use `GeeDeveloperTools`
as the repository name to run the offline portal and AWS template tests.
These checks use simulated GitHub and site responses and never deploy.

For [GeeAgentIntegrationTests](https://github.com/Project-Gee-MH-Advocacy/GeeAgentIntegrationTests),
place a clean GeeBackendService checkout beside the test package. Use
`GeeAgentIntegrationTests` as the repository name to check the router, gateway
and both Java workers together with offline model replies. No browser is needed.

For [GeeAgentPatientJourneyTests](https://github.com/Project-Gee-MH-Advocacy/GeeAgentPatientJourneyTests),
install the locked browser dependencies in that checkout too. Place a clean
GeeBackendService checkout beside it. Run the merge check with
`GeeAgentPatientJourneyTests` as the repository name to exercise the patient
page and Java gateway in Chromium. Both suites require the same backend
commit at the start and end, matching GitHub's current backend main.
The commit status includes that backend revision.

After pushing a rebased branch and opening the pull request, a maintainer can
use GitHub CLI with commit status write access. Replace 123 with the request
number and use the repository containing the reviewed commit.

~~~sh
node test/merge.mjs /path/to/jacoco/lib GeeFrontendWebApplication --publish 123
~~~

This reruns the tests and posts `Gee / merge tests` to the exact head commit.
Only the publisher contacts GitHub. No test logs or inputs are uploaded.
Check that the status is green and required reviews have passed before merging.
If the head or base changed, fetch, rebase, review and test the new commit.
If a check stopped, fix the failure and rerun it. Never mark a missing check
successful by hand. GitHub Actions stays paused here.

## Patient checks

Place clean checkouts of GeeBackendService, GeeAgentIntegrationTests and
GeeAgentPatientJourneyTests beside GeeTestingPlatform. Use the reviewed backend
commit and the latest main of both test packages. From GeeTestingPlatform run

~~~sh
npm ci --ignore-scripts
npm ci --prefix ../GeeAgentPatientJourneyTests --ignore-scripts
npx playwright install chromium
node test/patient.mjs
~~~

The [runner](test/patient.mjs) tests both Java slots, then runs the real
patient page in Chromium at 390 and 1280 pixels. Model replies and storage
are simulated. Use fictional data only. Require at least 75 matching journeys
at each width with no failures, cancellations, skips or unfinished tests.
The [chat checks](test/patient-browser.mjs) use axe-core, keep a draft through
a resize and compare the empty composer before and after. Images stay in memory.
This comparison only checks the two states in one browser run.

The standalone command does not publish a status. Use the full merge command
for a backend review. It checks the two test revisions against GitHub before
and after testing. If either moved, update that checkout and rerun. The
backend stays on the reviewed candidate. A missing suite blocks the check.

### Optional CodeBuild runner

The [test buildspec](buildspec-patient.yml) is for an isolated, unprivileged
Ubuntu standard 8.0 worker with no deployment access. Use a trusted
GeeTestingPlatform revision as the primary source. Supply three secondary
Git checkouts through read-only CodeConnections. Select the reviewed commits
as source versions and supply the same full commit IDs as environment values.

| Source identifier | Repository | Commit |
| --- | --- | --- |
| Primary | GeeTestingPlatform | `PLATFORM_SHA` |
| `backend` | GeeBackendService | `BACKEND_SHA` |
| `integration` | GeeAgentIntegrationTests | `INTEGRATION_SHA` |
| `journeys` | GeeAgentPatientJourneyTests | `JOURNEYS_SHA` |

Use a dedicated test role, private logs and no build artifacts. Run only
reviewed code. A clean environment is not a sandbox. The buildspec creates
no resources, posts no GitHub status and cannot replace the merge command.
It is independent of both DEV deployment jobs.

## Test shell scripts with Java

Use JDK 21, Git, Bash, Node.js 24 and jq. Run these commands here.
Before cloning siblings, use `java test/ScriptTests.java --list` to print their names.
Use `--help` to see how to pass a checkout path.

~~~sh
npm run test:scripts
npm run test:scripts -- ../GeeBackendService
npm run test:scripts -- --all
~~~

The first command checks this repo. The second checks one sibling.
The last checks every repository in the script test list.
The [business logic](https://github.com/Project-Gee-MH-Advocacy/GeeAgentBusinessLogicImpl) launcher
uses sibling clones for its offline test. Include the backend, orchestrator, Fact Checker and prompt catalogue.
Keep the checkouts side by side. Without the privacy repo, the telemetry
test checks the missing dependency message. The tests use local fixtures
and make no deployments.

Give each shell script its own Java test under `test/scripts/`.
Use the whole script path. Capitalize each part and append `Test.java`.
For example, `tests/gateway.sh` maps to `test/scripts/TestsGatewayShTest.java`.
For the technical guide, start both paths inside `documentation/`.
Run the test from the repository root.
Use a default-package class with a main method. Exercise the actual script.
Check what it writes, prints or rejects. Use local doubles for cloud tools.

The runner checks tracked and new unignored files. It finds `.sh`, `.bash`
and shell launchers with a Bash or sh shebang. Missing tests, orphan tests,
name collisions, compilation errors and test failures stop the run.
This checks behavior and pairing. It does not measure shell branch coverage.

## Check Java coverage

Use JDK 21, Node.js 24, Bash, Git, jq and an unpacked JaCoCo 0.8.16
distribution. Pass the directory containing both `jacocoagent.jar` and
`jacococli.jar`. Keep the repositories side by side under their GitHub names.
Run `java test/JavaCoverage.java --list` with JDK 21 alone to see those names.
Use `--help` to check the argument order.

~~~sh
npm run test:coverage -- /path/to/jacoco/lib GeeTestingPlatform
npm run test:coverage -- /path/to/jacoco/lib --all
~~~

The first command checks one repository. The second checks the full list locally.
The backend needs the pinned commits from its agent lockfile in the sibling
checkouts. The runner never fetches them. It runs offline builds and tests,
including the public site builders, with a temporary home directory.

Each repository must cover every branch and at least 90% of executable
lines. The check uses exact counts before rounding. A missing checkout,
failed build, failed test or missed target makes the command exit nonzero.
Repositories with only Java tests print `N/A`. Each measured repo prints
the location of its temporary JaCoCo XML and CSV reports.

The reports count application and tool classes, including unexecuted ones.
Test suites, their helpers and pinned code owned by other repos are outside
the totals. The backend has separate classpaths for the agent, workers and
other code. Its three reports contribute to one repository total.

To measure GeeAgentBusinessLogicImpl, pass that repository name instead of GeeTestingPlatform.
The runner builds the pinned dependencies in a temporary copy of the backend agent.
It compiles the local business logic and tests against those dependencies. Only the local
implementation counts towards the library's result. The backend excludes the pinned copy.

## Test the modular source finder

[Run the cross-repository checks](modules/README.md) with Node.js 24 and four sibling checkouts.
The prompts and privacy checkouts supply the two browser modules and their tests. This suite runs separately from `npm test`.

```mermaid
flowchart TD
    accTitle: Test the assembled source finder
    accDescr: Browser checks consume the same pinned modules and compare the counter vocabulary with Java.
    A["Routing Logic"] --> C["Verify pinned module bytes"]
    B["Privacy safeguards"] --> C
    B --> D["Compare browser counters"]
    E["Java observation labels"] --> D
    C --> F["Build the source finder"]
    F --> G["Repeat a click and change topics"]
    G --> K["Check the interpreter follow-up"]
    D --> H{"All checks passed?"}
    K --> H
    H -->|No| I["Inspect the failing boundary"]
    H -->|Yes| J["Review the rendered page"]
```

## Run the 13 contributor suites

From the repository root, choose the smallest run that covers your change.

- `node run.cjs --list` shows the tools each suite needs.
- `node run.cjs --doctor` checks the tools for all suites without running them.
- `node run.cjs web access` runs two suites with Node.js 24 alone.
- `node run.cjs --no-browser` runs all six suites that need no Chromium. Have Bash and JDK 21 ready.
- `npm test` runs all 13 suites after the installation below.

### Check your setup first

Run the setup check for just the suites you want. It uses the same names as the runner.

~~~sh
node run.cjs --doctor web access
node run.cjs --doctor --no-browser
node run.cjs --doctor forms beta
~~~

The first command checks Node alone. The second checks the six browser-free suites.
The third also needs a browser and OpenSSL. To check installed Chrome, use
`GEE_USE_CHROME=1 node run.cjs --doctor forms beta`.

The checker installs nothing and leaves existing reports in place. It checks the required tools
once and opens and closes the selected browser without loading a page. Exit code 2 means a tool
is missing or the selection is invalid. Fix the reported setup problem or copy the **Ready to run**
command to run the available suites now. A successful setup check is not a test result.

### Run selected suites

Each run shows time in ms per suite. If any suites fail or are blocked, copy the
printed `Rerun` command after fixing the problem. Exit code 1 means at least one
suite failed. Code 2 means a blocked run or an invalid selection. A passing
subset covers only those suites. Rerun the full set before claiming it passed.

Use **JDK 21**, Bash, Node.js 24 with npm and OpenSSL. The gateway, telemetry, dashboard data, monitoring checks and all [service contracts](services/README.md) run on Java 21.

Run the offline Java checks without installing a browser or any packages.

~~~bash
bash agent/test.sh
java services/Run.java
bash tests/gateway.sh unit
bash telemetry/run.sh
bash beta/monitoring.sh
~~~

For the complete suite, install Playwright and Chromium once.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm test
```

On Linux, use `npx playwright install --with-deps chromium` if you need browser system libraries.
Installation uses the network. The tests use local files, an in-memory service and a temporary
loopback server. Allow Java and Node.js to bind to 127.0.0.1 for contract and beta checks.

If you already have Google Chrome, you can skip the Chromium download.
Keep the locked Playwright package and run the full suite from Bash.

~~~sh
npm ci --ignore-scripts
GEE_USE_CHROME=1 npm test
~~~

The same option works for one suite, for example `GEE_USE_CHROME=1 node run.cjs forms`,
and for the separate source finder check. Include the browser name and version in the review.
If Chrome cannot start, check its installation or install Playwright Chromium and unset `GEE_USE_CHROME`.
The runner keeps your Chrome choice in retry commands for browser suites.

- **Command** — `npm run test:agent`
  - **What it checks** — [Java consumer contract](agent/README.md) for 17 synthetic requests, malformed responses and recovery
- **Command** — `npm run test:web`
  - **What it checks** — Question routing, search, consent, cancelled requests and corrupted source passages with a simulated browser
- **Command** — `npm run test:unit`
  - **What it checks** — Java tests for scoring, report integrity, missing results and output restrictions
- **Command** — `npm run test:contract`
  - **What it checks** — 132 Chromium checks across two chat fixtures, including privacy, urgent requests, draft clearing and unsafe generated replies
- **Command** — `npm run test:guidance`
  - **What it checks** — 420 multi-turn cases covering 1,140 replies, plus source integrity and session expiry
- **Command** — `npm run test:access`
  - **What it checks** — 11 permission, invitation, history and restore scenarios in a state model
- **Command** — `npm run test:forms`
  - **What it checks** — Four sign-in roles and challenge flows with simulated responses
- **Command** — `npm run test:advocacy`
  - **What it checks** — Five journeys, 243 practice letters, plan restoration, keyboard access and expiry
- **Command** — `npm run test:services`
  - **What it checks** — 36 service contracts and five simulated operational exercises
- **Command** — `npm run test:telemetry`
  - **What it checks** — 34 checks for metrics, report validation, privacy and activity
- **Command** — `npm run test:browser`
  - **What it checks** — Browser interaction, source mutations, consent, safety and search
- **Command** — `npm run test:beta`
  - **What it checks** — [Beta](beta/README.md) invitations, participant and operator flows, local TLS, scorecard and offline monitoring
- **Command** — `npm run test:dashboard`
  - **What it checks** — [Dashboard](dashboard/README.md) filters, history, missing values and privacy of exported reports

See [services](services/README.md), [telemetry](telemetry/README.md), [journeys](journeys/README.md) and [browser](browser/README.md)
for the fixture boundaries. The contract and guidance suites cover **552 cases**. The 1,140 replies are part of the 420 conversations.
The 60 emotional-support turns are deliberately ungraded for factual correctness.

## Paused GitHub workflows

The workflows below are paused, including manual and cross-repository calls. The private monitor uses the Bash launcher and JDK 21. Verify the caller pins this suite before any future release.
Both the repository setting and the individual workflows are disabled. A missing run is expected.

- **Paused workflow** — [Project Gee tests](.github/workflows/tests.yml)
  - **Local equivalent or purpose** — `npm test` runs the 13 suites listed by `node run.cjs --matrix`.
- **Paused workflow** — [Verify source finder integration](.github/workflows/modules.yml)
  - **Local equivalent or purpose** — `bash modules/check.sh` builds the frontend and checks the pinned modules.
- **Paused workflow** — [Agent consumer contract](.github/workflows/agent-contract.yml)
  - **Local equivalent or purpose** — `bash agent/test.sh` runs the Java contract separately. It also belongs to the 13 suites.
- **Paused workflow** — [Private checkout verification](.github/workflows/release.yml)
  - **Local equivalent or purpose** — A private caller verifies its own release checkout. Keep outputs private.
- **Paused workflow** — [Production site checks](.github/workflows/monitor.yml)
  - **Local equivalent or purpose** — A private caller checks published files. The offline fixtures exercise different inputs.

Keep the synthetic contract and guidance reports local. Record the tested revision and any blocked suites.

Locally, look in `reports/`. An exit code of `0` means all selected suites passed, `1` means a check
failed and `2` means a suite could not complete. A failure takes precedence over a blocked suite.

<a name="trigger-checks-from-another-repository"></a>

## Cross-repository checks

The [caller examples](release/README.md) document the paused configuration for a future approved restart.
A successful local test supplies no evidence of a deployment or a live monitor run.

## Verify the Java agent contract

Run `bash agent/test.sh` with JDK 21. The [consumer contract](agent/README.md) checks a synthetic DEV response,
rejects leaked drafts and tests recovery. This repository tests the contract against deliberately incorrect adapters.
GeeBackendService reruns the same 17 requests against its packaged Java handler. It also checks
24 cases for `GeeRpcFormat` v1, including version rejection and recovery. Those cases run in the
[private DEV build](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation#java-development-stack).
A passing public adapter test covers the original scenario contract only.

## Scope

These are versioned test fixtures. The `mac` fixture simulates a generator in Chromium on any supported
platform. No Apple device or live AI service is required. A passing run describes the checked-in
fixtures only. It does not test a deployed site, verify the correctness of legal advice or publish a release.

Read [CONTRIBUTING.md](CONTRIBUTING.md) to add a case or interpret a failure.
