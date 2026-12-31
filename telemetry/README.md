# Offline telemetry checks

[GeeTestingPlatform](../README.md) · [Local setup](../README.md#run-the-13-contributor-suites) · [Technical documentation](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation/blob/main/examples/GeeTestingPlatform.md)

Run `python3 telemetry/run.py` from the repository root. Python 3.12's standard library is enough.
The runner uses fictional events, numeric measurements, in-memory clients and a temporary HTML file.
No credentials, live logs, browser or network requests are involved.

| Suite | Checks | Coverage |
| --- | ---: | --- |
| [Assurance](test_assurance.py) | 5 | The 132-case contract manifest, guided report alignment, 1,140 replies, legacy rows and invalid data |
| [Build feed](test_build_feed.py) | 5 | Preview-only metrics, 16-run history, incomplete logs, retaining prior results and escaping embedded data |
| [Free-form reports](test_free_form.py) | 4 | Six synthetic receipts, claim counts, incomplete series and 12-run history |
| [Answer series](test_live_answers.py) | 5 | Nine base, 22 extended and 35 claim-aware metric series, missing values and invalid time buckets |
| [Fixture isolation](test_snapshot.py) | 2 | Synthetic directory and injected contact markers against the three browser snapshots |
| [Activity](test_activity.py) | 13 | Guest correlation, traffic categories, opt-outs, trend windows, partial pages, timing and restores |

The assurance suite uses the [same validator](../tests/gateway.py) as the guidance job.
The isolation tests inspect the [checked-in browser fixtures](../fixtures/).
The other suites exercise portable report logic and in-memory reference models.
The activity test classes correspond to `advocacy_guests`, `advocacy_traffic`, `advocacy_trends`,
`advocacy_web` and `public_telemetry`. These model tests cannot establish that the private
handlers, deployment templates or live dashboards behave correctly. Those checks need the release source.

Add fictional examples to the corresponding test module. Use reserved domains and numeric categories only.
When adding an observation, include an invalid or incomplete one as well.
