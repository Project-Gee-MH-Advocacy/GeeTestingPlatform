# Source finder integration

This is a local check for the public source finder and its two imported browser modules.
It uses Node.js 24, Bash, a SHA-256 command and five adjacent public checkouts. No cloud account is required.

## 1. Set up the checkouts

Use a fresh directory. Clone the repositories once while GitHub is reachable.

```bash
for repo in GeeAgentTelemetry GeeFrontendWebApplication GeeHorizontalPromptAndRouting GeePrivacySafeguards GeeTestingPlatform
do
  git clone "https://github.com/Project-Gee-MH-Advocacy/$repo.git" || exit 1
done
cd GeeTestingPlatform
bash modules/check.sh
```

The [runner](check.sh) reads sibling checkouts and builds the frontend into its own ignored `dist` directory.
The checks themselves run offline. The frontend lock verifies the two consumed JavaScript modules.
If a digest has moved, inspect the [lock](https://github.com/Project-Gee-MH-Advocacy/GeeFrontendWebApplication/blob/main/modules.lock)
and check out the indicated revisions in clean sibling clones before retrying.

## 2. Interpret the result

Expect two sets of nine routing and privacy tests, the aggregate counter check, three search tests,
five guide attempts and two [page checks](source-finder.test.mjs). A failure stops the runner.

The page harness imports the built site modules, reads the real source list from HTML and supplies a small
event target for each control. It exercises filtering, resetting, ambiguous topics, changed choices, privacy and
late events after departure. It intercepts fetch, never follows a source link and uses fictional phrases.
The check cannot establish layout, browser policy enforcement, assistive technology compatibility or live delivery.

Use the [frontend runbook](https://github.com/Project-Gee-MH-Advocacy/GeeFrontendWebApplication) to review those behaviours separately.
Report only the failing step and public revisions. Never include a real search or patient record.
