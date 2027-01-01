# Beta checks

[GeeTestingPlatform](../README.md) · [Local setup](../README.md#run-the-13-contributor-suites) · [Technical documentation](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation/blob/main/documentation/examples/GeeTestingPlatform.md)

Run `node beta/run.cjs` from the repository root after installing the shared browser dependencies.
Use Node.js 24, Playwright Chromium, JDK 21, OpenSSL and permission to listen on loopback.

- **Group** — Gate
  - **What runs** — A deterministic clock, 12 claims on one ticket, deadlines, revocation, a five-person cap, stop and simulated restart
- **Group** — Scorecard
  - **What runs** — Five observations at 320 pixels, a missed target, reload and a critical incident
- **Group** — Monitoring
  - **What runs** — Offline field validation of four fictional alarm requests, three budget notifications and malformed requests
- **Group** — Access
  - **What runs** — Chromium at 320, 390, 768 and 1440 pixels, consent, session isolation, the shared chat interface, nickname clearing and group exit
- **Group** — Operator
  - **What runs** — Issue, revoke, trial admission in another browser context, confirm stop and reset
- **Group** — TLS
  - **What runs** — A one-use HTTPS responder on loopback with a temporary certificate, hostname checks, cookie flags and replay rejection

The model uses predictable test codes and in-memory state. Never use it for authentication.
Chromium intercepts the fictional participant site. Its sessions and operator controls are test doubles.
The scorecard is a minimal fixture. The monitoring test checks fictional request fields locally without deploying resources or contacting AWS.
The checks leave the actual access server, durable database, production certificate, cloud alarms and operator installation unverified.

## Check monitoring without a browser

Run `bash beta/monitoring.sh` with a JDK. The [field list](monitoring-shapes.json) records the types, bounds,
required fields, allowed values and patterns used by the fixtures. It was derived from the
[AWS SDK for Java CloudWatch](https://github.com/aws/aws-sdk-java-v2/blob/c69d5a4315151e00b67f170b8a0ac008146e2f6e/services/cloudwatch/src/main/resources/codegen-resources/service-2.json)
and [Budgets](https://github.com/aws/aws-sdk-java-v2/blob/c69d5a4315151e00b67f170b8a0ac008146e2f6e/services/budgets/src/main/resources/codegen-resources/service-2.json)
service models at revision `c69d5a4`.

Only the fields exercised by these examples are included. Unknown fields fail the test.
Review the pinned models before adding fields. The check cannot verify server-side rules,
permissions, alert delivery or the current configuration of a live account.
