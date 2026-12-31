"""Exercise isolated outcomes without contacting either website or CloudWatch."""
import unittest
from unittest.mock import Mock
import free_form as f


class ReceiptChecks(unittest.TestCase):
    def test_claim_receipts(self):
        rows=[dict(site=site,id=q,code='a21007' if q==4 else 'a40017111',ms=5,reference=True)
              for site,q in f.CASES]
        counts,tests=f.expected(rows)
        self.assertEqual((counts['ClaimAudits'],counts['ClaimsSupported'],counts['ClaimsPresented'],
                          counts['ClaimRepliesPassed'],counts['NoFactualClaim']), (6,15,15,5,1))
        self.assertEqual(tests[0][-1],'111')

    def test_history_keeps_latest_verified_runs(self):
        data = {'freeForm': {'end': 10}, 'production': ['unchanged']}
        f.add_run(data, {'end': 5})
        self.assertEqual(data['freeForm']['end'], 10)
        for end in range(11, 23):
            f.add_run(data, {'end': end})
        f.add_run(data, {'end': 22, 'counts': {}})
        self.assertEqual([r['end'] for r in data['freeFormHistory']], list(range(22, 10, -1)))
        self.assertEqual(data['freeForm'], {'end': 22, 'counts': {}})
        self.assertEqual(data['production'], ['unchanged'])

    def test_validation_only(self):
        aws = Mock()
        results = [dict(Id='v'+str(i), StatusCode='Complete', Values=[1, 2]) for i in range(len(f.MEASURES))]
        aws.get_metric_data.return_value = {'MetricDataResults': results}
        self.assertEqual(f.observed(aws, 100, 120), dict.fromkeys(f.MEASURES, 3))
        for q in aws.get_metric_data.call_args.kwargs['MetricDataQueries']:
            metric = q['MetricStat']['Metric']
            self.assertEqual(metric['Namespace'], 'ProjectGee/Test')
            self.assertEqual(metric['Dimensions'], [dict(Name='Service', Value='GeeGateway'),
                                                    dict(Name='Suite', Value='LiveValidation')])
        results[0]['Values'] = []
        self.assertIsNone(f.observed(aws, 100, 120))
        results[0]['StatusCode'] = 'PartialData'
        with self.assertRaises(ValueError):
            f.observed(aws, 100, 120)

    def test_receipts(self):
        rows = [dict(site=site, id=q, code=code, ms=7.2, reference=True, privateField='discard')
                for (site, q), code in zip(f.CASES, ['a4001', 'a4002', 'a4003', 'a2110', 'a4004', 'a4005'])]
        counts, tests = f.expected(rows)
        self.assertEqual(counts, dict(Answers=6, NoMatch=1, SlowAnswer=1, Friction=1, AutoPass=1,
                         AutoWrongAnswer=3, AutoUngraded=2, AutoCheckError=1, IntentMismatch=1,
                         WordingMismatch=1, SourceMismatch=1))
        self.assertNotIn('discard', repr(tests))
        for bad in [dict(code='a400'), dict(ms=float('nan')), dict(id=999), dict(reference='yes')]:
            with self.assertRaises(ValueError):
                f.expected([{**rows[0], **bad}, *rows[1:]])


if __name__ == '__main__':
    unittest.main()
