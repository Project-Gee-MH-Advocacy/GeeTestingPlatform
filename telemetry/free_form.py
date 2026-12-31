"""Validate synthetic answer receipts, aggregate them and deduplicate test runs."""
import re
import build_feed as feed

CASES = ((0, 0), (0, 2), (0, 3), (0, 4), (1, 0), (1, 1))
MEASURES = ('Answers', 'NoMatch', 'SlowAnswer', 'Friction', 'AutoPass', 'AutoWrongAnswer',
            'AutoUngraded', 'AutoCheckError', 'IntentMismatch', 'WordingMismatch', 'SourceMismatch')


CLAIMS = tuple('ClaimAudits ClaimsSupported ClaimsContradicted ClaimsUnsubstantiated ClaimsMissingCondition ClaimsWrongNumber ClaimsInvalidEvidence ClaimAuditIncomplete NoFactualClaim ClaimRepliesPassed ClaimRepliesBlocked ClaimsPresented ClaimRouteBlocked'.split())

def expected(rows):
    feed.require(len(rows) == len(CASES))
    totals = dict.fromkeys(MEASURES, 0)
    audit = all(len(row.get('code', ''))>=6 for row in rows)
    if audit:
        totals.update(dict.fromkeys(CLAIMS,0))
    tests = []
    for row, (site, prompt) in zip(rows, CASES):
        feed.require((row['site'], row['id']) == (site, prompt))
        feed.require(re.fullmatch(r'a[0-4][01][01][0-5]'+(r'7(?:[1-6]{0,12}|[89])' if audit else ''), row['code']))
        ms, source = row['ms'], row['reference']
        feed.require(type(source) is bool and type(ms) in (int, float) and 0 <= ms < 60000)
        miss, slow, outcome = map(int, row['code'][2:5])
        tests.append([site, prompt, outcome, ms, source])
        if audit:
            marks=row['code'][6:]
            values=(1,*(marks.count(str(i)) for i in range(1,7)),marks=='8',not marks,
                    outcome==1 and marks!='8',outcome in (2,3,4) and marks!='8',
                    marks.count('1') if outcome==1 else 0,marks=='9')
            for key,value in zip(CLAIMS,values):
                totals[key]+=int(value)
            tests[-1].append(marks)
        for name, value in zip(MEASURES, (1, miss, slow, miss | slow, outcome == 1, outcome in (2, 3, 4),
                                         outcome in (0, 5), outcome == 5, outcome == 2, outcome == 3, outcome == 4)):
            totals[name] += value
    return totals, tests


def observed(client, start, end, measures=MEASURES):
    dimensions = [dict(Name='Service', Value='GeeGateway'), dict(Name='Suite', Value='LiveValidation')]
    queries = [dict(Id='v'+str(i), MetricStat=dict(Metric=dict(MetricName=name, Namespace='ProjectGee/Test',
               Dimensions=dimensions), Period=10, Stat='Sum'), ReturnData=True) for i, name in enumerate(measures)]
    result = client.get_metric_data(MetricDataQueries=queries, StartTime=start, EndTime=end)
    feed.require(not result.get('NextToken') and not result.get('Messages'))
    ids = {q['Id']: name for q, name in zip(queries, measures)}
    actual = {}
    for series in result['MetricDataResults']:
        name = ids.pop(series['Id'])
        feed.require(series['StatusCode'] == 'Complete')
        values = series['Values']
        if not values:
            return None
        feed.require(all(v >= 0 and v == int(v) for v in values))
        actual[name] = int(sum(values))
    feed.require(not ids)
    return actual


def add_run(data, report):
    """Keep a small, deduplicated record of confirmed synthetic runs only."""
    runs = [*data.get('freeFormHistory', []), data.get('freeForm'), report]
    by_end = {row['end']: row for row in runs if row}
    data['freeFormHistory'] = [by_end[t] for t in sorted(by_end, reverse=True)[:12]]
    data['freeForm'] = data['freeFormHistory'][0]
