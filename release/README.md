# Cross-repository checks

[GeeTestingPlatform](../README.md) · [Local setup](../README.md#run-the-13-contributor-suites) · [Technical documentation](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation/blob/main/documentation/examples/GeeTestingPlatform.md)

GitHub Actions is disabled. These examples document the configuration for a future approved restart.
Keep workflow calls, manual dispatches, publishing and scheduled checks paused.
Run `npm test` and the [source finder check](../modules/README.md) locally.
For local verification, `bash release/verify.sh` checks and packages a clean, reviewed private checkout.
Point `GEE_SOURCE_ROOT` to that checkout. Match the [release dependencies](../.github/workflows/release.yml),
including JDK 21, Node.js 24 and Playwright 1.62.1. Keep all release files private.
Packaging alone exercises neither the later Alpha and Gamma stages nor the published website.

- **Workflow** — [tests.yml](../.github/workflows/tests.yml)
  - **Code under test** — The 13 contributor suites and their versioned fixtures
  - **Where results appear** — This repository or the calling repository
- **Workflow** — [agent-contract.yml](../.github/workflows/agent-contract.yml)
  - **Code under test** — Standalone Java 21 consumer contract
  - **Where results appear** — This repository only
- **Workflow** — [modules.yml](../.github/workflows/modules.yml)
  - **Code under test** — The public source finder and four pinned public repositories
  - **Where results appear** — This repository or the calling repository
- **Workflow** — [release.yml](../.github/workflows/release.yml)
  - **Code under test** — The private caller's release checkout plus the 36 shared service cases
  - **Where results appear** — Private caller
- **Workflow** — [monitor.yml](../.github/workflows/monitor.yml)
  - **Code under test** — Published site files, using the private caller's monitor
  - **Where results appear** — Private caller

## Push, pull request or manual run

After an approved restart, the public caller can put the following in `.github/workflows/gee-tests.yml` in the calling repository.
Replace every `REVIEWED_SHA` with the same reviewed 40-character GeeTestingPlatform commit ID.
The two jobs use only public inputs. The source finder job validates the supplied SHA before checking out the tests.

```yaml
name: Project Gee checks
on:
  push:
    branches: ['**']
  pull_request:
  merge_group:
  workflow_dispatch:
permissions:
  contents: read
jobs:
  contributor:
    uses: Project-Gee-MH-Advocacy/GeeTestingPlatform/.github/workflows/tests.yml@REVIEWED_SHA
    with:
      tests_sha: REVIEWED_SHA

  modules:
    uses: Project-Gee-MH-Advocacy/GeeTestingPlatform/.github/workflows/modules.yml@REVIEWED_SHA
    with:
      tests_sha: REVIEWED_SHA
```

For a **private** repository containing the complete release tree under `outputs/`, add this job under the same
`jobs` key. Use the same reviewed revision. No secrets or cloud role are needed for release verification.

```yaml
  release:
    uses: Project-Gee-MH-Advocacy/GeeTestingPlatform/.github/workflows/release.yml@REVIEWED_SHA
    with:
      tests_sha: REVIEWED_SHA
```

The [runner](verify.sh) checks out no data of its own. The workflow gives it the caller's triggering revision.
Keep its application tests, fictional samples, templates and browser assets together in that checkout.
Exclude private records, workstation caches, live credentials and receipts. The runner rejects an incomplete source tree.

### What the private release job adds

The [Java template checks](Templates.java) inspect resource structure and packaged Java 21 Lambda handlers offline. They do not validate the entire CloudFormation resource specification. A maintainer can separately validate reviewed templates against AWS in the intended account before deployment.

The release job uses JDK 21 and Bash for the answer Lambda, website builds and preview monitor, including the offline Nova response checks and the public resource tests for both sites. GitHub collects reports directly.
The guidance command omits the AWS-specific metric export. Neither the packaging commands nor the tests deploy anything.

- **Check** — Conversations and reporting
  - **Public counterpart** — contract, guidance, unit
  - **Additional private coverage** — Candidate chat, scoring code, session and evidence handling
- **Check** — Pages, answers and citations
  - **Public counterpart** — web, browser
  - **Additional private coverage** — Both site builds, the answer handler and its template, source mutations and monitor
- **Check** — Routing and usage
  - **Public counterpart** — web, telemetry, dashboard
  - **Additional private coverage** — Actual routes, counters, guests, traffic and trends
- **Check** — Access and identity
  - **Public counterpart** — access, forms, services
  - **Additional private coverage** — Candidate roles, session restoration, browser login with a local broker and generated identity templates
- **Check** — Guidance tools and processing
  - **Public counterpart** — advocacy, services
  - **Additional private coverage** — Candidate model policy, alerts, plan storage, mail, media processing and queues
- **Check** — Build integrity
  - **Public counterpart** — Release script preflight in unit
  - **Additional private coverage** — JavaScript syntax, offline template checks, worker bundle, ZIP and HTML generation

A failed command stops release verification. When enabled, only a successful private default-branch push uploads the ten named
release outputs for seven days. The packaged `runtime.jar` supplies the page and account handlers. The answer JAR is tested locally and stays out of the website archive. Build it separately in the private checkout for a service release. Review both reports and the package contents before switching any release consumers.
The public jobs cannot validate these outputs. Live development-account exercises and physical device checks stay separate.

## Scheduled production checks

When enabled, the public browser job runs the synthetic monitor. To check the published site, the **private** release
repository can call the following workflow from a separate file on its protected default branch. Replace
`REVIEWED_SHA` with a reviewed commit ID.

```yaml
name: Production site checks
on:
  schedule:
    - cron: '17 0,6,12,18 * * *'
  workflow_dispatch:
permissions: {}
jobs:
  site:
    permissions:
      contents: read
      id-token: write
    uses: Project-Gee-MH-Advocacy/GeeTestingPlatform/.github/workflows/monitor.yml@REVIEWED_SHA
```

The reader job needs a protected `gee-monitor` environment in the private caller. Configure `GEE_AWS_ACCOUNT`,
`GEE_SITE_BUCKET` and `GEE_PROBE_ROLE` there. Restrict temporary access to that repository and environment,
read access to the published index, stylesheet and logo, and decryption for those objects. The browser job receives
only the three public files and runs without AWS credentials. No production role is used in pull request checks.

Only after an approved restart, run manually first and compare the 28 monitor turns with the same release. Set the private repository variable
`GEE_PROBE_ENABLED` to `true` to allow scheduled checks every six hours. Confirm the new reports and alerts
before retiring the existing triggers. This repository alone does not alter any AWS resources.
