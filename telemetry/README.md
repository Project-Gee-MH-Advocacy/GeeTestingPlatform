# Offline telemetry checks

[GeeTestingPlatform](../README.md) · [Local setup](../README.md#run-the-13-contributor-suites) · [Technical documentation](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation/blob/main/documentation/examples/GeeTestingPlatform.md)

Run `bash telemetry/run.sh` from the repository root. Use JDK 21. No dependency download is needed.
The runner uses fictional events, numeric measurements, in-memory clients and a temporary HTML file.
No credentials, live logs, browser or network requests are involved.

| Suite | Checks | Coverage |
| --- | ---: | --- |
| [Assurance](TestReports.java) | 5 | The 132-case contract manifest, guided report alignment, 1,140 replies, legacy rows and invalid data |
| [Build feed](TestReports.java) | 5 | Preview-only metrics, 16-run history, incomplete logs, retaining prior results and escaping embedded data |
| [Free-form reports](TestMetrics.java) | 4 | Six synthetic receipts, claim counts, incomplete series and 12-run history |
| [Answer series](TestMetrics.java) | 5 | Nine base, 22 extended and 35 claim-aware metric series, missing values and invalid time buckets |
| [Fixture isolation](TestReports.java) | 2 | Synthetic directory and injected contact markers against the three browser snapshots |
| [Activity](TestActivity.java) | 13 | Guest correlation, traffic categories, opt-outs, trend windows, partial pages, timing and restores |

The assurance suite uses the [same validator](../tests/Gateway.java) as the guidance job.
The isolation tests inspect the [checked-in browser fixtures](../fixtures/).
The other suites exercise portable report logic and in-memory reference models.
The activity test classes correspond to `advocacy_guests`, `advocacy_traffic`, `advocacy_trends`,
`advocacy_web` and `public_telemetry`. These model tests cannot establish that the private
handlers, deployment templates or live dashboards behave correctly. Those checks need the release source.

Add fictional examples to the corresponding test module. Use reserved domains and numeric categories only.
When adding an observation, include an invalid or incomplete one as well.
