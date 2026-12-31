"""Fictional examples, including failures which must never enter the dashboard."""
import contextlib
import io
import json
import sys
import unittest
from unittest.mock import patch
import gateway as g


def answer(checks=4, result="correct", ms=80, recovery=False):
    return dict(checks=checks, result=result, ms=ms, unexpectedRecovery=recovery)


def fixture():
    return [dict(id=key, flags=[], answers=[
        answer(result="ungraded" if i == 1 and "/comfort/" in key else "correct")
        for i in range(n)]) for key, n in g.EXPECTED.items()]


class Gateway(unittest.TestCase):
    def test_independent_signals(self):
        t = g.summarize([answer(), answer(4, "wrong"), answer(2, "correct", 2000),
                         answer(3, "ungraded"), answer(2, "wrong", 3000, True)])
        self.assertEqual(t, dict(Answers=5, CorrectAnswer=2, WrongAnswer=2, UngradedAnswer=1,
            Friction=2, UnexpectedRecovery=1, SlowAnswer=2, HighConfidenceWrong=1,
            LowConfidence=2, Confidence=75, ReplyLatency=1048, GatewayFailure=0))

    def test_friction_boundary_and_no_double_count(self):
        self.assertEqual(g.summarize([answer(ms=1999)])["Friction"], 0)
        self.assertEqual(g.summarize([answer(recovery=True)])["Friction"], 1)
        self.assertEqual(g.summarize([answer(ms=2000, recovery=True)])["Friction"], 1)

    def test_bad_input(self):
        for bad in [dict(checks=True), dict(checks=-1), dict(checks=5), dict(ms=float("nan")),
                    dict(ms=-1), dict(result="yes"), dict(unexpectedRecovery=1), dict(text="marker")]:
            with self.assertRaises(ValueError):
                g.summarize([{**answer(), **bad}])

    def test_full_suite(self):
        rows = fixture()
        rows[0]["flags"] = ["initial-evidence"]
        rows[0]["answers"][0]["result"] = "wrong"
        totals = g.validate(rows)
        self.assertEqual((totals["CorrectAnswer"], totals["WrongAnswer"], totals["UngradedAnswer"]),
                         (1079, 1, 60))
        doc = g.event(totals)
        self.assertEqual(set(doc), {"_aws", "Suite", "Service"} | set(g.UNITS))
        self.assertEqual(doc["_aws"]["CloudWatchMetrics"][0]["Dimensions"], [["Service", "Suite"]])
        self.assertFalse(any(k in json.dumps(doc) for k in ("initial-evidence", rows[0]["id"], "marker")))
        self.assertEqual(doc["HighConfidenceWrong"], 1)

    def test_report_integrity(self):
        for edit in (lambda r:r.pop(), lambda r:r[0].update(id=r[1]["id"]),
                     lambda r:r[0].update(flags=["marker"]), lambda r:r[0].update(text="marker"),
                     lambda r:r[0]["answers"].pop(), lambda r:r[0]["answers"][0].update(result="wrong")):
            rows = fixture()
            edit(rows)
            with self.assertRaises(ValueError):
                g.validate(rows)

    def test_failure_is_not_a_zero_run(self):
        with patch.object(sys, "argv", ["gateway.py"]), patch.object(g.subprocess, "run", side_effect=OSError("marker")):
            with contextlib.redirect_stdout(io.StringIO()) as output:
                self.assertEqual(g.main(), 2)
        self.assertEqual(json.loads(output.getvalue()), {"GatewayFailure": 1})

    def test_reject_cloud_output(self):
        with patch.object(sys,"argv", ["gateway.py","--cloudwatch"]), patch.dict(g.os.environ, {}, clear=True):
            with self.assertRaises(SystemExit), contextlib.redirect_stderr(io.StringIO()):
                g.main()


if __name__ == "__main__":
    unittest.main()
