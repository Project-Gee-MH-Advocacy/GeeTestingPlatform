# Dashboard checks

[GeeTestingPlatform](../README.md) · [Local setup](../README.md#run-the-13-contributor-suites) · [Technical documentation](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation/blob/main/documentation/examples/GeeTestingPlatform.md)

Run `node dashboard/run.cjs` from the repository root after installing JDK 21, Node.js 24,
Playwright and Chromium. The Java fixture uses the public [telemetry validators](../telemetry/)
to construct three fictional builds and anonymous activity. It reads no saved reports. The [Our Stats page](https://projectgee.com/rights/how-it-works?view=stats)
uses separate, dated answer reviews and timing runs. Its charts are outside this test.

Chromium checks the 552 case IDs and 1,140 simulated reply measurements in an exported report.
It exercises pagination, suite filters, keyboard expansion, history selection and filtered CSV
downloads. An older example has no reply measurements. A failed example has a flagged case and
420 missing results. The activity checks distinguish zero from missing data, filter two traffic
categories and verify that a fictional request marker stays out of browser inputs and exports.
The layout check runs at four widths and two text sizes.

This is a small test view for contributor use. It does not validate the private application layout,
authentication, refresh service, production history or deployed dashboards.
