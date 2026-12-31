"""Offline counterparts of five operator exercises. No cloud commands."""
import unittest
from unittest.mock import patch
from types import SimpleNamespace
from itertools import count
from casework import Desk
from pipeline import FIXTURES, detect
from speech import turns


class ReviewQueue:
    """Instant completion without network or media workers."""
    def __init__(self):
        self.ids = count()

    def intake(self, data, *_):
        return dict(id=f"JOB{next(self.ids)}", data=data, kind=detect(data),
                    status="REVIEW", draft=True, grants=[])


def desk():
    with patch("casework.configure", return_value=ReviewQueue()):
        return Desk("fictional")


def denied(fn):
    try:fn()
    except PermissionError:return
    raise AssertionError('request should have been denied')

def exercise(d,jobs):
    assert not d.hydrate()['records']
    for name,job in jobs.items():
        r=d.get(job)
        assert 'timeline' not in r and not r.get('pageUIDs')
        output=d.output(r)
        assert not output['pageUIDs']
        member='Friend or Family Member'
        denied(lambda:d.inline(job,0,member))
        assert d.inline(job,0,'admin')
        if name=='signal.mp3':
            d.decide(job,'reject')
            denied(lambda:d.inline(job,0,'admin'))
            continue
        if name=='dialogue.mp4':
            assert len({t['speaker'] for t in output['turns']})>=2
            assert all(t['end']>=t['start']>=0 for t in output['turns'])
        d.decide(job,'defer')
        record=dict(title='Synthetic fixture',seq=0,matters=['Medical','Divorce'],category='Legal Document',
            created='2026-12-30',event='',reporter={'key':'00000000'},description='A fictional test.',
            people=[dict(key='10000000',kind='Friend',name='Alex',icon='U')],roles=[member],
            approval=dict(job=job,comment='Synthetic approval'),file=dict(name=name,fixture=r['sha']))
        if output['turns']:record['speakers']={output['turns'][0]['speaker']:'10000000'}
        denied(lambda:d.save({**record,'roles':['Medical Treatment Provider']},'Admin',job))
        asset=d.save(record,'Admin',job)
        denied(lambda:d.save(record,'Admin',job))
        id=asset['id']
        assert len(id)==8 and len(set(asset['pageUIDs']))==len(asset['pageUIDs'])>0
        assert d.get(id)['timeline']=='approved'
        assert d.inline(id,0,member)
        denied(lambda:d.inline(id,0,'Medical Treatment Provider'))
        original=asset['pageUIDs']
        asset.update(seq=1,title='Updated',roles=['Retained Legal Counsel'],category='Medical Record')
        asset=d.save(asset,'Admin')
        assert asset['pageUIDs']!=original
        denied(lambda:d.inline(id,1,member))
        denied(lambda:d.inline(id,0,'admin'))
        asset['deleted']=asset.pop('file')
        asset['seq']=2
        asset=d.save(asset,'Admin')
        assert 'timeline' not in d.get(id)
        denied(lambda:d.inline(id,2,'admin'))
        asset['file']=asset.pop('deleted')
        asset['seq']=3
        asset=d.save(asset,'Admin')
        assert d.inline(id,3,'Retained Legal Counsel')
    restored=d.hydrate()
    assert not restored['jobs'] and len(restored['records'])==24


def controls(snapshot):
    return (all(snapshot.public_access_block) and not snapshot.public and snapshot.versioning
            and snapshot.kms_key == snapshot.expected_key and snapshot.rotation
            and snapshot.table_encrypted and snapshot.recovery
            and len(snapshot.queues) == 4
            and all(q["encrypted"] and q["mappings"] == ["enabled"]
                    and q["backlog"] == 0 for q in snapshot.queues))


def operations(events, started, backup):
    return backup == "COMPLETED" and any(
        r["name"] == "AlertTest" and r["state"] == "ALARM" and r["time"] >= started for r in events
    )


class OfflineExercises(unittest.TestCase):
    def test_dev_records(self):
        d = desk()
        jobs = {name: d.intake(sha) for sha, name in FIXTURES.items()}
        self.assertEqual({d.poll(job)["status"] for job in jobs.values()}, {"REVIEW"})
        exercise(d, jobs)

    def test_dev_batch(self):
        d = desk()
        names = {name: sha for sha, name in FIXTURES.items()}
        kinds = {"note.txt": "text", "desk.png": "image", "pattern.mp4": "video", "signal.wav": "audio"}
        jobs = {d.intake(names[name]): kind for _ in range(25) for name, kind in kinds.items()}
        self.assertEqual(len(jobs), 100)
        for job, kind in jobs.items():
            state, row = d.poll(job), d.get(job)
            self.assertEqual(state["status"], "REVIEW")
            self.assertTrue(row["draft"])
            self.assertNotIn("timeline", row)
            self.assertFalse(row["grants"])
            self.assertEqual(state["output"]["kind"], kind)
            self.assertFalse(state["output"]["pageUIDs"])
        self.assertEqual(len(d.hydrate()["jobs"]), 100)
        self.assertFalse(d.hydrate()["records"])
        for role in ("Medical Treatment Provider", "Retained Legal Counsel", "Friend or Family Member"):
            self.assertFalse(d.index(role))

    def test_dev_controls(self):
        queue = dict(encrypted=True, mappings=["enabled"], backlog=0)
        baseline = dict(public_access_block=[True]*4, public=False, versioning=True, kms_key="sample",
                        expected_key="sample", rotation=True, table_encrypted=True, recovery=True, queues=[queue]*4)
        self.assertTrue(controls(SimpleNamespace(**baseline)))
        for change in (dict(public=True), dict(rotation=False), dict(kms_key="wrong"), dict(recovery=False),
                       dict(versioning=False), dict(queues=[dict(queue, backlog=1)]*4),
                       dict(queues=[dict(queue, mappings=[])]*4)):
            self.assertFalse(controls(SimpleNamespace(**{**baseline, **change})))

    def test_dev_operations(self):
        example = dict(name="AlertTest", state="ALARM", time=1000)
        self.assertTrue(operations([example], 1000, "COMPLETED"))
        for outcome in ("RUNNING", "FAILED", "ABORTED", "EXPIRED"):
            self.assertFalse(operations([example], 1000, outcome))
        for change in (dict(state="OK"), dict(time=999), dict(name="Unrelated")):
            self.assertFalse(operations([dict(example, **change)], 1000, "COMPLETED"))

    def test_dev_speech(self):
        sample = {"results": {"items": [
            dict(label="one", start="0.3", end="0.75", text="hello"),
            dict(label="two", start="1", end="1.42", text="hi")
        ]}}
        replies = turns(sample)
        self.assertEqual({r["speaker"] for r in replies}, {"one", "two"})
        self.assertTrue(all(row["end"] > row["start"] >= 0 and row["text"] for row in replies))
