"""Model a fixed-size window of anonymous answers without an SDK or service."""
import math
import os
from assurance import require

SERIES = tuple("Answers Confidence LowConfidence NoMatch SlowAnswer Friction RatedAnswer CorrectAnswer WrongAnswer".split())
if os.getenv("GEE_LIVE_CHECKS") == "1":
    SERIES += tuple("AutoPass AutoWrongAnswer AutoUngraded AutoCheckError HighConfidenceMismatch IntentMismatch "
                    "WordingMismatch SourceMismatch BugReports BugAnswer BugSource BugInterface BugOther".split())
    if os.getenv("GEE_LIVE_CLAIMS") == "1":
        from free_form import CLAIMS
        SERIES += CLAIMS


def queries():
    dimensions = [dict(Name="Service", Value="GeeGateway"), dict(Name="Suite", Value="LiveAnswers")]
    return [dict(Id=f"m{i}", MetricStat=dict(
        Metric=dict(Namespace="ProjectGee/Test", MetricName=name, Dimensions=dimensions),
        Period=10, Stat="Average" if name == "Confidence" else "Sum"
    ), ReturnData=True) for i, name in enumerate(SERIES)]


def collect(client, now):
    end = int(now) // 10 * 10
    start = end - 3600
    query = queries()
    response = client.get_metric_data(MetricDataQueries=query, StartTime=start, EndTime=end)
    require(not response.get("NextToken") and not response.get("Messages"))
    pending = {item["Id"]: i for i, item in enumerate(query)}
    points = {}
    for item in response["MetricDataResults"]:
        require(item["StatusCode"] == "Complete" and item["Id"] in pending)
        col = pending.pop(item["Id"])
        stamps, values = item["Timestamps"], item["Values"]
        require(len(values) == len(stamps) <= 360)
        for stamp, value in zip(stamps, values):
            t = stamp.timestamp()
            require(t % 10 == 0 and start <= t < end)
            require(type(value) in (int, float) and math.isfinite(value) and 0 <= value <= 100_000_000)
            if SERIES[col] == "Confidence":
                require(value <= 100)
            else:
                require(value == int(value))
            row = points.setdefault(int(t), [None] * len(query))
            require(row[col] is None)
            row[col] = value
    require(not pending)
    return {"end": end, "points": [[stamp, *row] for stamp, row in sorted(points.items())]}
