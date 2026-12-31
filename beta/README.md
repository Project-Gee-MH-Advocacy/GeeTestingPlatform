# Beta checks

[GeeTestingPlatform](../README.md) · [Local setup](../README.md#run-the-13-contributor-suites) · [Technical documentation](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation/blob/main/examples/GeeTestingPlatform.md)

Run `node beta/run.cjs` from the repository root after installing the shared browser and Python dependencies.
Use Node.js 24, Playwright Chromium, Python 3.12, OpenSSL and permission to listen on loopback.

| Group | What runs |
| --- | --- |
| Gate | A deterministic clock, 12 claims on one ticket, deadlines, revocation, a five-person cap, stop and simulated restart |
| Scorecard | Five observations at 320 pixels, a missed target, reload and a critical incident |
| Monitoring | Offline SDK validation of four fictional alarm requests, three budget notifications and malformed requests |
| Access | Chromium at 320, 390, 768 and 1440 pixels, consent, session isolation, the shared chat interface, nickname clearing and group exit |
| Operator | Issue, revoke, trial admission in another browser context, confirm stop and reset |
| TLS | A one-use HTTPS responder on loopback with a temporary certificate, hostname checks, cookie flags and replay rejection |

The model uses predictable test codes and in-memory state. Never use it for authentication.
Chromium intercepts the fictional participant site. Its sessions and operator controls are test doubles.
The scorecard is a minimal fixture. The SDK checks request shapes without deploying resources or contacting AWS.
The checks leave the actual access server, durable database, production certificate, cloud alarms and operator installation unverified.
