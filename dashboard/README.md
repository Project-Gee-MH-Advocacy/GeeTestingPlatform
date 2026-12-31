# Dashboard checks

Run `node dashboard/run.cjs` from the repository root after installing Python 3.12, Node.js 24,
Playwright and Chromium. The Python fixture uses the public [telemetry validators](../telemetry/)
to construct three fictional builds and anonymous activity. It reads no saved reports.

Chromium checks the 552 case IDs and 1,140 simulated reply measurements in an exported report.
It exercises pagination, suite filters, keyboard expansion, history selection and filtered CSV
downloads. An older example has no reply measurements. A failed example has a flagged case and
420 missing results. The activity checks distinguish zero from missing data, filter two traffic
categories and verify that a fictional request marker stays out of browser inputs and exports.
The layout check runs at four widths and two text sizes.

This is a small test view for contributor use. It does not validate the private application layout,
authentication, refresh service, production history or deployed dashboards.
