# Source finder integration

[GeeTestingPlatform](../README.md) · [Local setup](../README.md#run-the-13-contributor-suites) · [Technical documentation](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation/blob/main/examples/GeeTestingPlatform.md)

GitHub Actions is disabled. Use Node.js 24, Bash, a SHA-256 command and five adjacent public checkouts.
The [workflow file](../.github/workflows/modules.yml) records the four dependency revisions.
Use the same reviewed test revision and dependencies when reproducing a result. No cloud account is required.

## 1. Set up the checkouts

Use a fresh directory. These five revisions reproduce one integration run. The standalone frontend
walkthrough can use a newer revision. Record the five commits together when comparing results.

```bash
for repo in GeeAgentTelemetry GeeFrontendWebApplication GeeHorizontalPromptAndRouting GeePrivacySafeguards GeeTestingPlatform
do
  git clone "https://github.com/Project-Gee-MH-Advocacy/$repo.git" || exit 1
done
git -C GeeAgentTelemetry switch --detach 0e94a1b21cd1c87d4fbc7c458cb235e25206f51d || exit 1
git -C GeeFrontendWebApplication switch --detach 057cde03661640c52d3affc8c3401afa1e9be55a || exit 1
git -C GeeHorizontalPromptAndRouting switch --detach d186d77c6314a2c6ad9071ae47c803b528e0ef3a || exit 1
git -C GeePrivacySafeguards switch --detach 8fd0738d40212f6768c641a0e3c85fcb3f57c641 || exit 1
git -C GeeTestingPlatform switch --detach 8da2eb280cc9db7b7d12b1b7964b74295f9323d1 || exit 1
cd GeeTestingPlatform || exit 1
bash modules/check.sh
```

The [runner](check.sh) reads sibling checkouts and builds the frontend into its own ignored `dist` directory.
The checks themselves run offline. The frontend lock verifies the two consumed JavaScript modules.
If a digest has moved, inspect the [lock](https://github.com/Project-Gee-MH-Advocacy/GeeFrontendWebApplication/blob/057cde03661640c52d3affc8c3401afa1e9be55a/modules.lock)
and check out the indicated revisions in clean sibling clones before retrying.

## 2. Interpret the result

Expect 18 routing tests and nine privacy tests, the aggregate counter check, three search tests,
five guide attempts and two [page checks](source-finder.test.mjs). A failure stops the runner.

The page harness imports the built site modules, reads the real source list from HTML and supplies a small
event target for each control. It exercises filtering, resetting, ambiguous topics, changed choices, privacy and
late events after departure. It intercepts fetch, never follows a source link and uses fictional phrases.
The check cannot establish layout, browser policy enforcement, assistive technology compatibility or live delivery.

Use the [frontend runbook](https://github.com/Project-Gee-MH-Advocacy/GeeFrontendWebApplication) to review those behaviours separately.
Report only the failing step and public revisions. Never include a real search or patient record.
