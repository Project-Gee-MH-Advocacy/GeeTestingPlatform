"""Validate the public-facing fields of a fictional test snapshot without AWS or a live chat."""
from copy import deepcopy
import unittest

import assurance as report


def contract():
    return [dict(mode=k.split("/")[0], id=k.split("/")[1], flags=[]) for k in report.CONTRACT]


def guided():
    return [dict(id=key, flags=[], answers=[
        dict(checks=3, ms=80 + i, result="ungraded" if i == 1 and "/comfort/" in key else "correct",
             unexpectedRecovery=False) for i in range(n)]) for key, n in report.gateway.EXPECTED.items()]


class Assurance(unittest.TestCase):
    def test_contract(self):
        rows = contract()
        self.assertEqual(len(rows), 132)
        self.assertEqual(report.strict(rows), {})
        rows[1]["flags"] = ["echo"]
        self.assertEqual(report.strict(rows), {"mac/phn": ["echo"]})

    def test_private_or_incomplete_contract(self):
        for change in (lambda x: x.pop(), lambda x: x[0].update(x[1]), lambda x: x[1].update(comment="marker"),
                       lambda x: x[1].update(flags=["marker"]), lambda x: x[0].update(mode="unexpected")):
            rows = contract()
            change(rows)
            with self.assertRaises(ValueError):
                report.strict(rows)

    def test_legacy_guidance(self):
        rows = [dict(id=k, flags=[]) for k in report.gateway.EXPECTED]
        self.assertEqual(report.guided(rows), {"guided": {}})
        rows[0]["flags"] = ["marker"]
        with self.assertRaises(ValueError):
            report.guided(rows)

    def test_alignment(self):
        rows = guided()
        rows[0]["flags"] = ["initial-evidence"]
        rows[0]["answers"][0].update(result="wrong", unexpectedRecovery=True, ms=2111)
        summary = report.guided(list(reversed(rows)))
        self.assertEqual(summary["wrong"], [0])
        self.assertEqual(summary["recovery"], [0])
        self.assertEqual(summary["ms"][0], 2111)
        self.assertEqual(len(summary["ms"]), 1140)
        self.assertEqual(len(summary["ungraded"]), 60)
        self.assertEqual(summary["guided"], {rows[0]["id"]: ["initial-evidence"]})

    def test_invalid_guidance(self):
        baseline = guided()
        for change in (lambda x: x.pop(), lambda x: x[0].update(x[1]), lambda x: x[0].update(text="marker"),
                       lambda x: x[0]["answers"][0].update(raw="marker"), lambda x: x[1].pop("answers")):
            rows = deepcopy(baseline)
            change(rows)
            with self.assertRaises(ValueError):
                report.guided(rows)


if __name__ == "__main__":
    unittest.main()
