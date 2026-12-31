"""Create deterministic examples through the public validators, without reading logs."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "telemetry"))
import activity_fixture as activity
import assurance
from build_feed import pack
from test_assurance import contract, guided


def examples():
    baseline = contract()
    conversations = guided()
    # Distinct latencies let the test detect reordering and percentile errors.
    times = iter(range(1140, 0, -1))
    for case in conversations:
        for answer in case["answers"]:
            answer["ms"] = next(times)
    latest = dict(number=3, contract=assurance.strict(baseline),
                  **assurance.guided(conversations[::-1]))
    baseline[1]["flags"] = ["echo"]
    failed = dict(number=2, contract=assurance.strict(baseline))
    legacy = dict(number=1, contract=latest["contract"],
                  **assurance.guided([{"id": c["id"], "flags": []} for c in conversations]))
    return [latest, failed, legacy]


def activity_report():
    # The original strings must never reach the browser or exported reports.
    marker = "fictional-marker"
    visits = [dict(day=30-age, loads=count) for age, count in ((0, 4), (4, 8), (22, 36), (31, 999))]
    headers = {"user-agent": "HeadlessChrome " + marker, "sec-fetch-site": "same-origin"}
    hints = [activity.traffic(h, activity.SITES[0]) for h in (
        headers, {"user-agent": marker, "sec-fetch-site": "cross-site"})]
    events = [dict(timestamp=10, site=1, page=1, request=marker, nickname=marker),
              dict(timestamp=12, site=2, page=0, request="missing", nickname=marker)]
    record = dict(id=marker, status=303, latency=17, bytes=0, backendMs=10, backendStatus=200)
    return dict(loads=activity.history(visits, 30, "loads"),
                paint=activity.history(visits, 30, "paint"), hints=hints,
                **activity.guest_rows(events, [record]))


if __name__ == "__main__":
    print(pack(dict(contract=assurance.CONTRACT, guided=assurance.gateway.EXPECTED,
                    builds=examples(), traffic=activity_report())))
