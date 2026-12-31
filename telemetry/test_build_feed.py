"""Validate synthetic build history and dashboard reports in memory."""
from copy import deepcopy
from datetime import datetime, timedelta, timezone
import json
import tempfile
from pathlib import Path
import unittest
from unittest.mock import Mock, patch

import build_feed as feed


def report():
    return dict(Service="GeeGateway", Suite="PublicPreview",
                _aws={"CloudWatchMetrics":[{"Namespace":"ProjectGee/Test"}]},
                Answers=28, CorrectAnswer=26, WrongAnswer=0, UngradedAnswer=2,
                Friction=0, SlowAnswer=0, UnexpectedRecovery=0, HighConfidenceWrong=0, LowConfidence=4,
                Confidence=82.143, ReplyLatency=8.643, GatewayFailure=0, ignored="untrusted")


class FeedTests(unittest.TestCase):
    def test_synthetic_only(self):
        metrics = feed.extract_metrics(report())
        self.assertEqual(set(metrics),set(feed.MEASURES))
        for change in [dict(Suite="LiveAnswers"), dict(Confidence=float("nan")), dict(Answers=True),
                       dict(Friction=2), dict(HighConfidenceWrong=1), dict(CorrectAnswer=27),
                       dict(ReplyLatency=-6), dict(Service="different")]:
            with self.assertRaises(ValueError):
                feed.extract_metrics({**report(),**change})
        self.assertEqual(feed.extract_metrics({**report(),"GatewayFailure":1}),{"GatewayFailure":1})

    def test_build_order_and_history_limit(self):
        cb = Mock()
        cb.list_builds_for_project.return_value = {"ids":list(range(20))}
        cb.batch_get_builds.return_value = {"builds":[dict(
            projectName=feed.CHECKS, buildNumber=i, buildComplete=i!=19, endTime=True,
            buildStatus="IN_PROGRESS" if i==19 else "FAILED" if i%2 else "SUCCEEDED") for i in range(20)]}
        done,active=feed.completed(cb,feed.CHECKS)
        self.assertEqual(active,[19])
        self.assertEqual([b["buildNumber"] for b in done], list(range(18,2,-1)))

    def test_prod_reports(self):
        logs=Mock()
        stamp=datetime.now(timezone.utc)
        job=dict(startTime=stamp,endTime=stamp+timedelta(seconds=37),buildStatus="SUCCEEDED",buildNumber=7,
                 logs=dict(groupName=feed.GROUP,streamName="fixed"))
        logs.filter_log_events.return_value={"events":[{"message":"ignored line"},
              {"message":json.dumps({**report(),"Suite":"Other"})},{"message":json.dumps(report())}]}
        result=feed.production(logs,[job],[])
        self.assertEqual(result[0]["metrics"]["Answers"],28)
        self.assertNotIn("untrusted",json.dumps(result))
        self.assertEqual(feed.production(logs,[job],result),result)
        self.assertEqual(logs.filter_log_events.call_count,1)
        logs.filter_log_events.return_value["events"].append({"message":json.dumps({**report(),"ReplyLatency":80})})
        self.assertNotIn("metrics",feed.production(logs,[job],[])[0])
        self.assertNotIn("metrics",feed.production(logs,[{**job,"logs":{}}],[])[0])

    def test_failed_reads_preserve_all_last_good_records(self):
        data=dict(asOf="earlier",prodAsOf="earlier",releaseAsOf="earlier",patientAsOf="earlier",
                  builds=[{"number":11}],production=[{"number":7}],releases=[{}],patientReleases=[{}])
        saved=deepcopy(data)
        session=Mock()
        session.list_builds_for_project.side_effect=RuntimeError("untrusted")
        session.releases.side_effect = RuntimeError("untrusted")
        session.patient_releases.side_effect = RuntimeError("untrusted")
        feed.sync(data, session)
        for k,v in saved.items():
            self.assertEqual(data[k],v)
        self.assertEqual(data["issues"],["DEV","PROD","Releases","Project Gee website"])
        self.assertNotIn("untrusted",json.dumps(data))

    def test_offline_update_changes_data_only(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/"archive.html"
            tag='<script type="application/json" id="gee-feed">'
            path.write_text("before"+tag+'{}'+'</script>after')
            data={"tag":"</script>"}
            feed.update_copy(path,data)
            self.assertEqual(path.read_text(),"before"+tag+feed.pack(data)+"</script>after")
            self.assertEqual(path.read_text().count("</script>"),1)


if __name__ == "__main__":
    unittest.main()
