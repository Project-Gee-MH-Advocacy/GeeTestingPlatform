"""In-memory reference model for the anonymous activity report. Only fictional inputs."""
from urllib.parse import urlsplit
import math
import re

SITES = ("first.invalid", "second.invalid")
BROWSER_ERRORS = {"script": "ScriptErrors", "resource": "AssetErrors", "promise": "PromiseErrors"}
ROUTES = {"guide", "story", "sources", "about", "privacy"}


def source(referrer, site):
    value = urlsplit(referrer)
    if value.scheme != "https" or value.netloc != site:
        return 0
    return {"/landing": 1, "/get-help": 2}.get(value.path.rstrip("/"), 0)


def traffic(headers, site):
    if any(headers.get(k) == "1" for k in ("dnt", "sec-gpc")):
        return None
    agent = headers.get("user-agent")
    if not isinstance(agent, str):
        return None
    kind = {"none": 1, "same-origin": 2, "same-site": 3, "cross-site": 4}.get(headers.get("sec-fetch-site"), 0)
    other = next(s for s in SITES if s != site)
    ref = urlsplit(headers.get("referer", ""))
    if ref.scheme == "https" and ref.netloc in {other, "www." + other}:
        kind = 5
    classes = ("headlesschrome", "googlebot", "discordbot", "uptimerobot", "curl/")
    tool = next((i for i, category in enumerate(classes, 1) if category in agent.lower()), 0)
    return [kind, tool, int(headers.get("sec-fetch-user") == "?1"),
            3 if headers.get("sec-fetch-mode") == "navigate" else 0,
            int(headers.get("sec-fetch-dest") == "document"),
            int(headers.get("protocol") == "HTTP/2"), int(headers.get("method") == "GET")]


def split_hints(rows):
    fields = []
    stripped = []
    for row in rows:
        if len(row) not in (9, 10):
            raise ValueError("Unexpected record width")
        hints = row[9] if len(row) == 10 else None
        if len(row) == 10 and (
            not isinstance(hints, list) or len(hints) != 7 or not any(hints)
            or not all(type(v) is int and 0 <= v <= cap for v, cap in zip(hints, (5, 5, 1, 3, 1, 1, 1)))
        ):
            raise ValueError("Invalid traffic category")
        stripped.append(row[:9])
        fields.append(hints)
    return stripped, fields


def health(site, headers, body, *, cookies=False, query=False, encoded=False, restore=False):
    """Return HTTP status and numeric categories. Never echo the request."""
    if (cookies or query or encoded or "cookie" in headers
            or headers.get("origin") != "https://" + site
            or headers.get("content-type") != "text/plain"
            or headers.get("x-gee-health") != "1"
            or headers.get("sec-fetch-site") != "same-origin"
            or any(headers.get(key) == "1" for key in ("dnt", "sec-gpc"))):
        return 403, {}
    if restore:
        if body is None:
            return 200, {"restores": 1}
        return (200, {body: 1, "restores": 1}) if body in ROUTES else (400, {})
    if not isinstance(body, str):
        return 400, {}
    if body in BROWSER_ERRORS:
        return 204, {BROWSER_ERRORS[body]: 1}
    match = re.fullmatch(r"v([nrb])([01x]{4})([cw]?)", body)
    if not match:
        return 400, {}
    navigation, flags, size = match.groups()
    counters = {"BrowserLoads": 1}
    if navigation in ("r", "b"):
        counters["Reloads" if navigation == "r" else "HistoryNavigations"] = 1
    if size:
        counters["Compact" if size == "c" else "Wide"] = 1
    for name, flag in zip(("First", "DOM", "Load", "Paint"), flags):
        if flag != "x":
            counters["Slow" + name] = int(flag) * 100
    return 204, counters


def guest_rows(events, records):
    """Correlate once by exact match. The returned rows have no ids or text."""
    lookup = {item["id"]: item for item in records}
    output = []
    incomplete = False
    for event in events:
        if not all(type(event[k]) is int and event[k] in (0, 1, 2) for k in ("site", "page")):
            incomplete = True
            continue
        record = lookup.get(event["request"])
        values = [None] * 5
        if record is None:
            incomplete = True
        else:
            values = [record[k] for k in ("status", "latency", "bytes", "backendMs", "backendStatus")]
            if not all(type(n) is int and n >= 0 for n in values):
                values = [None] * 5
                incomplete = True
        output.append([event["timestamp"], event["site"], event["page"], 1, *values])
    return {"incomplete": incomplete, "rows": output}


def history(records, day, field, threshold=1):
    sums = []
    for span in (1, 7, 30):
        total = sum(row.get(field, 0) for row in records if 0 <= day - row["day"] < span)
        sums.append(total if total >= threshold else None)
    return sums


def pages(read, now):
    """Collapse pages into numeric observations with 0 complete, 1 partial or 2 unavailable."""
    rows = []
    token = None
    seen = set()
    bad = False
    while True:
        try:
            page = read(token)
        except RuntimeError:
            return [2, []]
        for entry in page["events"]:
            values = [entry.get(k) for k in ("timestamp", "status", "latency", "bytes", "backendMs", "backendStatus")]
            if (not all(type(v) in (int, float) and math.isfinite(v) and v >= 0 for v in values)
                    or not 100 <= values[1] <= 599 or not now - 3_600_000 <= values[0] < now):
                bad = True
                continue
            rows.append(values)
        token = page.get("next")
        if not token:
            return [int(bad), rows]
        if token in seen or len(seen) >= 32:
            return [1, rows]
        seen.add(token)
