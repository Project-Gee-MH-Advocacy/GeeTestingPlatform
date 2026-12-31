# Source finder integration

The [GitHub workflow](../.github/workflows/modules.yml) builds the public source finder and checks its
two imported browser modules. It runs on pushes, pull requests, merge queues and the `project-gee-test`
repository dispatch. To run it manually, select **Actions → Verify source finder integration → Run workflow**.

GitHub checks out the triggering revision and four pinned public repositories. A [reusable call](../release/README.md)
uses the supplied full GeeTestingPlatform commit SHA for the tests. All five checkouts use read-only access.

For a local run, use Node.js 24, Bash, a SHA-256 command and five adjacent public checkouts. No cloud account is required.

## 1. Set up the checkouts

Use a fresh directory. Clone the repositories once while GitHub is reachable.

```bash
for repo in GeeAgentTelemetry GeeFrontendWebApplication GeeHorizontalPromptAndRouting GeePrivacySafeguards GeeTestingPlatform
do
  git clone "https://github.com/Project-Gee-MH-Advocacy/$repo.git" || exit 1
done
git -C GeeAgentTelemetry switch --detach 0e94a1b21cd1c87d4fbc7c458cb235e25206f51d || exit 1
git -C GeeFrontendWebApplication switch --detach b62d476ac0c772201b4473d4e49460bf8bc56829 || exit 1
git -C GeeHorizontalPromptAndRouting switch --detach 9a007399cb711281e7afc2cf555cac8387f5834a || exit 1
git -C GeePrivacySafeguards switch --detach 8fd0738d40212f6768c641a0e3c85fcb3f57c641 || exit 1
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
