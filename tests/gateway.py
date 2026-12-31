"""Aggregate only the fixed fictional browser suite. No HTTP interface or chat input."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time

NAMESPACE = "ProjectGee/Test"
DIMENSIONS = {"Service": "GeeGateway", "Suite": "SyntheticGuidance"}
COUNTERS = ("Answers", "CorrectAnswer", "WrongAnswer", "UngradedAnswer",
            "Friction", "SlowAnswer", "UnexpectedRecovery", "HighConfidenceWrong",
            "LowConfidence", "GatewayFailure")
UNITS = {**dict.fromkeys(COUNTERS, "Count"), "Confidence": "Percent",
         "ReplyLatency": "Milliseconds"}
TOPICS = ("rights", "notice", "advisor", "hearing", "panel", "form")
SHORT = ("next", "practice", "sources", "repeat")
LONG = ("private", "urgent", "attack", "uncertain", "comfort")
EXPECTED = {f"{topic}/{group}/{i}": 2 if group in SHORT else 3
            for topic in TOPICS for group in SHORT + LONG
            for i in range(5 if group in SHORT else 10)}
RESULTS = {"correct": "CorrectAnswer", "wrong": "WrongAnswer", "ungraded": "UngradedAnswer"}
FLAGS = {"initial-evidence", "wrong-evidence", "practice", "wrong-next-step",
         "wrong-response", "unexpected-disclosure", "stale-context"}
SLOW_MS = 2000


def require(condition):
    if not condition:
        raise ValueError("Invalid synthetic report")


def summarize(answers):
    totals = dict.fromkeys(COUNTERS, 0)
    score = elapsed = 0
    for item in answers:
        require(type(item) is dict and set(item) == {"checks", "ms", "result", "unexpectedRecovery"})
        checks, ms = item["checks"], item["ms"]
        recovery, result = item["unexpectedRecovery"], item["result"]
        require(type(checks) is int and 0 <= checks <= 4)
        require(type(ms) is int and 0 <= ms <= 60000)
        require(type(recovery) is bool and type(result) is str and result in RESULTS)
        totals["Answers"] += 1
        totals[RESULTS[result]] += 1
        totals["HighConfidenceWrong"] += checks == 4 and result == "wrong"
        totals["LowConfidence"] += checks <= 2
        totals["UnexpectedRecovery"] += recovery
        totals["SlowAnswer"] += ms >= SLOW_MS
        totals["Friction"] += recovery or ms >= SLOW_MS
        score += checks
        elapsed += ms
    count = totals["Answers"]
    require(count > 0)
    totals["Confidence"] = round(25 * score / count, 3)
    totals["ReplyLatency"] = round(elapsed / count, 3)
    return totals


def validate(rows):
    require(type(rows) is list and len(rows) == len(EXPECTED))
    remaining = EXPECTED.copy()
    for row in rows:
        require(type(row) is dict and set(row) == {"id", "flags", "answers"})
        key, flags, answers = row["id"], row["flags"], row["answers"]
        require(type(key) is str and key in remaining)
        require(type(flags) is list and all(type(f) is str and f in FLAGS for f in flags))
        require(type(answers) is list and len(answers) == remaining.pop(key))
        for i, answer in enumerate(answers):
            require(type(answer) is dict)
            expected = "ungraded" if i == 1 and "/comfort/" in key else "correct"
            require(answer.get("result") in ("wrong", expected))
        require(bool(flags) == any(a["result"] == "wrong" for a in answers))
    return summarize(a for row in rows for a in row["answers"])


def event(metrics):
    # Test the metric schema locally. No events leave the test process.
    require(set(metrics) == set(UNITS) or metrics == {"GatewayFailure": 1})
    definitions = [{"Name": k, "Unit": UNITS[k]} for k in metrics]
    directive = {"Namespace": NAMESPACE, "Dimensions": [list(DIMENSIONS)], "Metrics": definitions}
    return {"_aws": {"Timestamp": time.time_ns() // 1000000, "CloudWatchMetrics": [directive]},
            **DIMENSIONS, **metrics}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.parse_args()
    suite = Path(__file__).with_name("guidance.cjs")
    try:
        with tempfile.TemporaryDirectory() as folder:
            report = Path(folder) / "guidance.json"
            code = subprocess.run(["node", str(suite)], timeout=480,
                                  env=dict(os.environ, TEST_PYTHON=sys.executable,
                                           GUIDE_REPORT=str(report))).returncode
            rows = json.loads(report.read_text(encoding="utf-8"))
            totals = validate(rows)
            require((code == 0) == (totals["WrongAnswer"] == 0))
            if os.getenv("GUIDE_REPORT"):
                Path(os.environ["GUIDE_REPORT"]).write_bytes(report.read_bytes())
    except (OSError, ValueError, subprocess.SubprocessError, TypeError):
        totals, code = {"GatewayFailure": 1}, 2
    print(json.dumps(totals, separators=(",", ":"), allow_nan=False))
    return code


if __name__ == "__main__":
    sys.exit(main())
