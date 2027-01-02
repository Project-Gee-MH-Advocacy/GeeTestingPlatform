# Source finder integration

[GeeTestingPlatform](../README.md) · [Local setup](../README.md#run-the-13-contributor-suites) · [Technical documentation](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation/blob/main/documentation/examples/GeeTestingPlatform.md)

GitHub Actions is disabled. Use Node.js 24, Bash, a SHA-256 command and five adjacent checkouts.
All five repositories are public. The two browser modules and their tests come from
**GeeLargeLanguageModelPrompts** and **GeePrivacySafeguards**. To test without those checkouts, run [the public web tests](../README.md#try-a-change).
The [workflow file](../.github/workflows/modules.yml) records the four dependency revisions.
Use the same reviewed test revision and dependencies when reproducing a result. No cloud account is required.

## 1. Set up the checkouts

Use a fresh directory. Clone the five repositories below.
Keep this suite at the revision that supplied these instructions. Record all five commit IDs before running.

```bash
for repo in GeeAgentTelemetry GeeFrontendWebApplication GeeLargeLanguageModelPrompts GeePrivacySafeguards GeeTestingPlatform
do
  git clone "https://github.com/Project-Gee-MH-Advocacy/$repo.git" || exit 1
done
git -C GeeAgentTelemetry switch --detach 0e94a1b21cd1c87d4fbc7c458cb235e25206f51d || exit 1
git -C GeeFrontendWebApplication switch --detach 8cda09f8654cb2c1d92aaa38d1584e087581bdb1 || exit 1
git -C GeeLargeLanguageModelPrompts switch --detach 9a8a205c8f09af11d59150d6589875d19df5a541 || exit 1
git -C GeePrivacySafeguards switch --detach 8fd0738d40212f6768c641a0e3c85fcb3f57c641 || exit 1
for repo in GeeAgentTelemetry GeeFrontendWebApplication GeeLargeLanguageModelPrompts GeePrivacySafeguards GeeTestingPlatform
do
  printf '%s %s\n' "$repo" "$(git -C "$repo" rev-parse HEAD)"
done
cd GeeTestingPlatform || exit 1
bash modules/check.sh
```

The [runner](check.sh) reads sibling checkouts and builds the frontend into its own ignored `dist` directory.
The checks themselves run offline. The frontend lock verifies the two consumed JavaScript modules.
If a digest has moved, inspect the [lock](https://github.com/Project-Gee-MH-Advocacy/GeeFrontendWebApplication/blob/8cda09f8654cb2c1d92aaa38d1584e087581bdb1/modules.lock)
and check out the indicated revisions in clean sibling clones before retrying.

## 2. Check the current source finder in Chromium

Use the reviewed frontend candidate or current main for this test. The historical
fixture above predates the Enter key fix. Use the module digests in the candidate's
lockfile. Run `npm ci --ignore-scripts`, then `npx playwright install chromium`
and `npm run test:finder`. With Chrome already installed, use
`GEE_USE_CHROME=1 npm run test:finder` after installing the locked dependencies.

The [browser test](source-finder.browser.mjs) serves the built files in memory.
It checks 320, 390, 768, 1024 and 1440 pixel widths. A held Enter must leave
the confirmation open. A new press applies the choice. Clear returns focus
to search. The four links and help remain available without JavaScript.
Unexpected requests fail the test. This does not test physical phone keyboards
or screen readers.

## 3. Interpret the result

Expect 18 routing tests and nine privacy tests, the aggregate counter check, three search tests,
five guide attempts and two [page checks](source-finder.test.mjs). A failure stops the runner.

The page harness imports the built site modules, reads the real source list from HTML and supplies a small
event target for each control. It exercises filtering, resetting, ambiguous topics, repeated clicks, interpreter follow-ups, privacy and
late events after departure. It intercepts fetch, never follows a source link and uses fictional phrases.
The check cannot establish layout, browser policy enforcement, assistive technology compatibility or live delivery.

Use the [frontend runbook](https://github.com/Project-Gee-MH-Advocacy/GeeFrontendWebApplication) to review those behaviours separately.
Report the failing step and public revisions. Keep private source files and credentials out of reports. Never include a real search or patient record.
