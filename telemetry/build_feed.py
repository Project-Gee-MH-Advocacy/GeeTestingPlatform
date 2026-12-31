"""Synthetic check history and offline HTML export. Clients are supplied by the tests."""
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import tempfile

import assurance as qa

CHECKS = "preview"
GROUP = "fictional-reports"
LIMIT = 16
STATES = {"SUCCEEDED", "FAILED", "STOPPED", "TIMED_OUT", "FAULT"}
MEASURES = ("Answers", "CorrectAnswer", "WrongAnswer", "UngradedAnswer", "Friction",
            "SlowAnswer", "UnexpectedRecovery", "HighConfidenceWrong", "LowConfidence",
            "GatewayFailure", "Confidence", "ReplyLatency")
require = qa.require


def now():
    return qa.timestamp(datetime.now(timezone.utc))


def pack(data):
    return json.dumps(data, separators=(",", ":"), ensure_ascii=True, allow_nan=False).replace("<", r"\u003c")


def atomic(path, text):
    with tempfile.NamedTemporaryFile("w", encoding="utf8", dir=path.parent, delete=False) as f:
        f.write(text)
        f.flush()
        os.fsync(f.fileno())
    try:
        os.replace(f.name, path)
    finally:
        Path(f.name).unlink(missing_ok=True)


def completed(client, name):
    ids = client.list_builds_for_project(projectName=name, sortOrder="DESCENDING")["ids"][:32]
    if not ids:
        return [], []
    found = client.batch_get_builds(ids=ids)
    require(not found.get("buildsNotFound"))
    builds = sorted(found["builds"], key=lambda b:b["buildNumber"], reverse=True)
    require(all(b["projectName"] == name and type(b["buildNumber"]) is int for b in builds))
    finished = [b for b in builds if b.get("buildComplete") and b.get("endTime") and b["buildStatus"] in STATES]
    running = [b["buildNumber"] for b in builds if b["buildStatus"] == "IN_PROGRESS"]
    return finished[:LIMIT], running


def extract_metrics(event):
    # Accept one fixed synthetic series. Do not retain the rest of an EMF event or any log text.
    require(event["Suite"] == "PublicPreview" and event["Service"] == "GeeGateway")
    require(event["_aws"]["CloudWatchMetrics"][0]["Namespace"] == "ProjectGee/Test")
    if event.get("GatewayFailure") == 1:
        return {"GatewayFailure": 1}
    out = {k:event[k] for k in MEASURES}
    require(all(type(out[k]) is int and 0 <= out[k] <= 28 for k in MEASURES[:-2]))
    require(out["Answers"] == 28 and out["GatewayFailure"] == 0)
    require(sum(out[k] for k in ("CorrectAnswer","WrongAnswer","UngradedAnswer")) == 28)
    require(type(out["Confidence"]) in (float, int) and 0 <= out["Confidence"] <= 100)
    require(type(out["ReplyLatency"]) in (float, int) and 0 <= out["ReplyLatency"] <= 60000)
    require(out["HighConfidenceWrong"] <= out["WrongAnswer"])
    require(max(out["SlowAnswer"], out["UnexpectedRecovery"]) <= out["Friction"] <= out["SlowAnswer"] + out["UnexpectedRecovery"])
    return out


def production(client, jobs, old):
    past = {r["number"]:r for r in old}
    records = []
    for b in jobs:
        start, end = b["startTime"], b["endTime"]
        row = dict(number=b["buildNumber"], status=b["buildStatus"], end=qa.timestamp(end),
                   start=qa.timestamp(start), seconds=round((end-start).total_seconds()))
        prev = past.get(row["number"])
        if prev and prev.get("end") == row["end"] and prev.get("metrics"):
            records.append(prev)
            continue
        logs = b.get("logs", {})
        if logs.get("groupName") == GROUP and logs.get("streamName"):
            try:
                result = client.filter_log_events(logGroupName=GROUP, logStreamNames=[logs["streamName"]],
                                                   filterPattern='"PublicPreview"', limit=12)
                reports = []
                for e in result["events"]:
                    text = e["message"].strip()
                    if "{" not in text:
                        continue
                    try:
                        event = json.loads(text[text.index("{"):])
                        reports.append(extract_metrics(event))
                    except (KeyError, IndexError, TypeError, ValueError):
                        continue
                if reports and all(r == reports[0] for r in reports):
                    row["metrics"] = reports[0]
            except Exception:
                # Preserve a failed build even if logging never started or its report has expired.
                row["metricsUnavailable"] = True
        records.append(row)
    return records


def sync(data, client):
    """Replace each successful section independently. A failed read retains its last sample."""
    issues = []
    for name, target, checked in (("DEV", "builds", "asOf"), ("PROD", "production", "prodAsOf")):
        try:
            jobs, active = completed(client, name)
            previous = data.get(target, [])
            if previous and (not jobs or jobs[0]["buildNumber"] < previous[0]["number"]):
                raise ValueError("Build history regressed")
            if name == "PROD":
                rows = production(client, jobs, previous)
            else:
                rows = [{"number": b["buildNumber"], "status": b["buildStatus"]} for b in jobs]
            data.update({target: rows, checked: now(), target+"Running": active})
        except (RuntimeError, KeyError, TypeError, ValueError):
            issues.append(name)
    for name, target, checked, read in (
        ("Releases", "releases", "releaseAsOf", client.releases),
        ("Project Gee website", "patientReleases", "patientAsOf", client.patient_releases),
    ):
        try:
            data.update({target: read(), checked: now()})
        except (RuntimeError, KeyError, TypeError, ValueError):
            issues.append(name)
    data["issues"] = issues
    data["polled"] = now()


def update_copy(path, data):
    # The archive embeds its own data. No browser, local server or AWS scripts are needed to read it.
    if path.is_file():
        old = path.read_text()
        before, start, rest = old.partition('<script type="application/json" id="gee-feed">')
        if not start:
            return
        original, end, after = rest.partition('</script>')
        if end and original != pack(data) and path.read_text() == old:
            atomic(path, before + start + pack(data) + end + after)
