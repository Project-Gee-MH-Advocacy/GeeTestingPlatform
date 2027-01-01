# Offline Chromium checks

[GeeTestingPlatform](../README.md) · [Local setup](../README.md#run-the-13-contributor-suites) · [Technical documentation](https://github.com/Project-Gee-MH-Advocacy/GeeTechnicalDocumentation/blob/main/documentation/examples/GeeTestingPlatform.md)

After installing the repository dependencies and the Playwright Chromium browser, run `node browser/run.cjs` from the repository root. A failed group does not prevent the other groups from running. Any failure makes the command exit with an error.

- `monitor.cjs` runs 14 conversation turns at each of two screen widths. It checks follow-ups, evidence links, confidence counts, urgent wording, fallback behaviour and clearing. Two of the 28 replies are comfort responses with no factual grade.
- `sources.cjs` runs 30 guide cases and 8 question review cases. It then injects 13 separate faults into wording, evidence and links and checks that each affected reply is withheld.
- `consent.cjs` exercises 86 safety inputs, including repeat cases, and 6 variations at each of three screen widths. It checks consent, question editing, what can leave the browser, mocked failures, source validation and clearing an outstanding request.
- `search.cjs` covers source search, direct links, filter counts, empty results, focus and 200% text at 320, 390 and 1280 pixels.

The public browser scripts in `fixtures/` and `../web/fixtures/` run in minimal page shells. Playwright intercepts requests to synthetic origins and fails unexpected requests. Phone numbers and destinations are fictional. The tests use no cloud credentials or live services. The result describes these fixture versions and does not establish live service availability, production page layout or the accuracy of legal or medical information.

When updating fixtures, keep the content synthetic. Update the rendering and evidence fixtures independently and run the mutation cases before submitting a change.
