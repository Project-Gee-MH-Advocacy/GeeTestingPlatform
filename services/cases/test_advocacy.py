"""Synthetic source QA. No user, external reference library or network required."""
from datetime import date, timedelta
from pathlib import Path
import sys, unittest
from source_review import inspect, fingerprint, CHECKED, MAX_AGE_DAYS

class Review(unittest.TestCase):
    def setUp(self):
        self.today=date.fromisoformat(CHECKED)
        self.refs={'hearing':dict(part='00000001',asset='00000002',seq=0,url='https://example.invalid/test',
                    location='test',excerpt='Synthetic passage',directory=False)}
        self.facts={'hearing':'Sample question','panel':'Sample answer'}
        self.expected={'hearing':fingerprint('hearing',self.refs['hearing'],self.facts)}
    def issues(self,days=0):
        return inspect(self.refs,self.facts,self.expected,self.today+timedelta(days=days))['hearing']['flags']
    def test_freshness(self):
        self.assertEqual([],self.issues(MAX_AGE_DAYS))
        for days in (-1,MAX_AGE_DAYS+1):
            self.assertEqual(['Recheck due'],self.issues(days))
    def test_conflict(self):
        self.refs['other']=dict(self.refs['hearing'],seq=1)
        self.assertIn('Conflicting copies',self.issues())
    def test_missing(self):
        self.refs.clear()
        self.assertEqual(['Missing reference'],self.issues())
    def test_claim_change(self):
        for key in self.facts:
            old=self.facts[key]
            self.facts[key]='Other answer'
            self.assertIn('Source or answer changed',self.issues())
            self.facts[key]=old
    def test_evidence_change(self):
        row=self.refs['hearing']
        for key in row:
            old=row[key]
            row[key]='changed'
            self.assertIn('Source or answer changed',self.issues())
            row[key]=old
