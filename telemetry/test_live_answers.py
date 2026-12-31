"""Exercise an in-memory answer metrics contract. All events are synthetic."""
from datetime import datetime, timezone
import unittest
from unittest.mock import Mock

import metric_fixture as live


class LiveAnswers(unittest.TestCase):
    def test_claim_audits(self):
        import os,runpy
        from unittest.mock import patch
        with patch.dict(os.environ, {"GEE_LIVE_CHECKS":"1","GEE_LIVE_CLAIMS":"1"}):
            reader=runpy.run_path(live.__file__)
        metrics=reader["queries"]()
        self.assertEqual(len(metrics),35)
        self.assertEqual([m['MetricStat']['Metric']['MetricName'] for m in metrics[22:]],
                         'ClaimAudits ClaimsSupported ClaimsContradicted ClaimsUnsubstantiated ClaimsMissingCondition ClaimsWrongNumber ClaimsInvalidEvidence ClaimAuditIncomplete NoFactualClaim ClaimRepliesPassed ClaimRepliesBlocked ClaimsPresented ClaimRouteBlocked'.split())
        self.assertTrue(all(m['MetricStat']['Stat']=='Sum' for m in metrics[22:]))

    def setUp(self):
        self.client=Mock()
        self.stamp=1_700_000_000
        self.results=[dict(Id=q["Id"], StatusCode="Complete", Timestamps=[],Values=[]) for q in live.queries()]
        self.client.get_metric_data.return_value={"MetricDataResults":self.results}

    def read(self):
        return live.collect(self.client,self.stamp+4)

    def test_fixed_scope(self):
        self.assertEqual(self.read(),{"end":self.stamp,"points":[]})
        request=self.client.get_metric_data.call_args.kwargs
        self.assertEqual(request["EndTime"]-request["StartTime"],3600)
        self.assertEqual(len(request["MetricDataQueries"]),9)
        for q in request["MetricDataQueries"]:
            series=q["MetricStat"]
            self.assertEqual(series["Period"],10)
            self.assertEqual(series["Metric"]["Namespace"],"ProjectGee/Test")
            self.assertEqual(series["Metric"]["Dimensions"],[dict(Name="Service",Value="GeeGateway"),dict(Name="Suite",Value="LiveAnswers")])
            self.assertEqual(series["Stat"],"Average" if series["Metric"]["MetricName"]=="Confidence" else "Sum")

    def test_independent_ratings_and_scores(self):
        for i,v in enumerate([4,62.5,2,0,1,1,3,1,2]):
            self.results[i].update(Timestamps=[datetime.fromtimestamp(self.stamp-(10 if i>=6 else 20),timezone.utc)],
                                   Values=[v],Label="discard this")
        self.results.reverse()
        self.assertEqual(self.read()["points"],[
            [self.stamp-20,4,62.5,2,0,1,1,None,None,None],
            [self.stamp-10,None,None,None,None,None,None,3,1,2]])

    def test_automatic_checks_and_category_only_reports(self):
        import os
        import runpy
        from unittest.mock import patch
        with patch.dict(os.environ, {"GEE_LIVE_CHECKS":"1"}):
            reader=runpy.run_path(live.__file__)
        queries=reader["queries"]()
        keys=[q["MetricStat"]["Metric"]["MetricName"] for q in queries]
        self.assertEqual(keys,list(live.SERIES[:9])+[
            "AutoPass","AutoWrongAnswer","AutoUngraded","AutoCheckError","HighConfidenceMismatch",
            "IntentMismatch","WordingMismatch","SourceMismatch",
            "BugReports","BugAnswer","BugSource","BugInterface","BugOther"])
        for q in queries[9:]:
            self.assertEqual(q["MetricStat"]["Stat"],"Sum")
            self.assertEqual(q["MetricStat"]["Metric"]["Dimensions"],queries[0]["MetricStat"]["Metric"]["Dimensions"])
        rows=[dict(Id=q["Id"],StatusCode="Complete",Timestamps=[],Values=[]) for q in queries]
        for i,v in enumerate([4,85,1,1,0,1,None,None,None,2,1,1,0,1,0,0,1,2,0,1,1,0]):
            if v is not None:
                rows[i].update(Timestamps=[datetime.fromtimestamp(self.stamp-10,timezone.utc)],Values=[v])
        self.client.get_metric_data.return_value={"MetricDataResults":list(reversed(rows))}
        points=reader["collect"](self.client,self.stamp+6)["points"]
        self.assertEqual(points,[[self.stamp-10,4,85,1,1,0,1,None,None,None,2,1,1,0,1,0,0,1,2,0,1,1,0]])

    def test_reject_partial_or_invalid_data(self):
        for change in [dict(StatusCode="PartialData"),dict(Id="other"),dict(Values=[1]),
                       dict(Values=[-1],Timestamps=[datetime.fromtimestamp(self.stamp-10,timezone.utc)]),
                       dict(Values=[1],Timestamps=[datetime.fromtimestamp(self.stamp,timezone.utc)]),
                       dict(Values=[float("nan")],Timestamps=[datetime.fromtimestamp(self.stamp-10,timezone.utc)])]:
            saved=self.results[0]
            self.results[0]={**saved,**change}
            with self.assertRaises(ValueError):
                self.read()
            self.results[0]=saved
        self.client.get_metric_data.return_value["NextToken"]="more"
        with self.assertRaises(ValueError):
            self.read()


if __name__=="__main__":
    unittest.main()
