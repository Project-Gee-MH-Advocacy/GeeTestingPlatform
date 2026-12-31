import sys,os,unittest,io,json,hashlib
from pathlib import Path
from unittest.mock import patch
here=Path(os.environ["GEE_SOURCE_ROOT"]).resolve() / "outputs/tests" if os.getenv("GEE_SOURCE_ROOT") else None
from moto import mock_aws
from pipeline import *
from media import page_uid
from pypdf import PdfReader
import speech
from decimal import Decimal
class Processing(unittest.TestCase):
 def setUp(self):
    self.mock=mock_aws();self.mock.start();self.addCleanup(self.mock.stop)
    env=patch.dict(os.environ,{'AWS_DEFAULT_REGION':'ca-central-1','BUCKET':'synthetic-tests','KEY':'synthetic-key','TABLE':'Tests'})
    env.start();self.addCleanup(env.stop)
    self.s=s=Store()
    s.s3.create_bucket(Bucket=s.bucket,CreateBucketConfiguration={'LocationConstraint':'ca-central-1'})
    s.s3.put_bucket_versioning(Bucket=s.bucket,VersioningConfiguration={'Status':'Enabled'})
    for kind in TYPES:os.environ[kind.upper()+'_QUEUE']=s.queue.create_queue(QueueName=kind)['QueueUrl']
    if here:
        config=json.loads((here.parent/'AWS/dev/FictionalDev.json').read_text())['Resources']['Records']['Properties']
    else:
        from pipeline import TABLE_SCHEMA
        config=TABLE_SCHEMA
    boto3.client('dynamodb').create_table(TableName='Tests',**{k:config[k] for k in ['KeySchema','AttributeDefinitions','GlobalSecondaryIndexes','BillingMode']})
    self.data=(here/'fictional/note.txt').read_bytes() if here else SAMPLES['note.txt']
    self.r=s.intake(self.data,'Legal Document',['Medical','Divorce'],'SELF','A fictional review item.','2026-12-30')
    self.id=self.r['id'];self.version=self.r['version']
 def tag(self,value='NO_THREATS_FOUND'):
    self.s.s3.put_object_tagging(Bucket=self.s.bucket,Key='intake/'+self.id,VersionId=self.version,Tagging={'TagSet':[{'Key':'GuardDutyMalwareScanStatus','Value':value}]})
 def work(self):
    self.tag();self.s.route(self.id,self.version)
    msg=json.loads(self.s.queue.receive_message(QueueUrl=os.environ['TEXT_QUEUE'])['Messages'][0]['Body'])
    self.assertEqual(set(msg),{'id','version'})
    self.assertEqual(self.s.work('text',msg),'review')
    self.assertEqual(self.s.work('text',msg),'duplicate')
 def test_approval(self):
    self.work()
    s=self.s
    role='Friend or Family Member'
    def results():return list(s.lookup('guest',role,True))
    self.assertEqual(results(),[])
    with self.assertRaises(PermissionError):s.review(self.id,self.version,[dict(account='guest',role='Medical Treatment Provider')],'Admin')
    asset=s.review(self.id,self.version,[dict(account='guest',role=role)],'Admin','Reviewed.')
    self.assertEqual(len(asset),8)
    self.assertNotEqual(asset,self.id)
    self.assertEqual(results()[0]['id'],asset)
    self.assertEqual(list(s.lookup('guest','Medical Treatment Provider',True)),[])
    self.assertEqual(list(s.lookup('guest',role,True,start='2026-12-31')),[])
    self.assertEqual(list(s.lookup('other',role,True)),[])
    with self.assertRaises(PermissionError):list(s.lookup('guest',role,False))
    with self.assertRaises(PermissionError):s.review(self.id,self.version,[],'Admin')
    self.assertEqual(len(s.get(asset)['pageUIDs']),1)
    s.table.update_item(Key={'id':asset},UpdateExpression='SET grants=:g',ExpressionAttributeValues={':g':[]})
    self.assertEqual(results(),[])
 def test_workstation(self):
    from casework import Desk
    with patch('casework.configure',return_value=self.s):
        desk=Desk('suite')
        other=Desk('different')
    role='Friend or Family Member'
    denied='Medical Treatment Provider'
    job=desk.intake(digest(self.data))
    self.id=job.upper();self.version=self.s.get(self.id)['version']
    self.assertEqual(desk.poll(job)['status'],'SCAN')
    self.assertFalse(desk.index(role))
    with self.assertRaises(PermissionError):other.poll(job)
    self.tag('THREATS_FOUND')
    self.assertEqual(desk.poll(job)['status'],'QUARANTINED')
    self.work()
    desk.decide(job,'defer')
    self.assertFalse(desk.hydrate()['records'])
    record=dict(title='Synthetic',seq=0,matters=['Medical','Divorce'],category='Legal Document',
        created='2026-12-30',event='',reporter={'key':'00000000'},description='Fictional test.',
        people=[],roles=[role],approval=dict(job=job,comment='Synthetic approval'),file=dict(name='note.txt',fixture=digest(self.data)))
    with self.assertRaises(PermissionError):desk.save({**record,'roles':[denied]},'Admin',job)
    a=desk.save(record,'Admin',job)
    self.assertEqual(desk.index(role),{a['id']:0})
    self.assertFalse(other.index(role))
    self.assertFalse(desk.index(denied))
    with self.assertRaises(PermissionError):desk.save(record,'Admin',job)
    a.update(seq=1,deleted=a.pop('file'))
    a=desk.save(a,'Admin')
    self.assertFalse(desk.index(role))
    with self.assertRaises(PermissionError):desk.inline(a['id'],1,role)
    a.update(seq=2,file=a.pop('deleted'))
    desk.save(a,'Admin')
    self.assertEqual(desk.index(role),{a['id']:2})
    self.assertEqual(len(desk.hydrate()['records']),3)
 def test_scan(self):
    for v in (None,'THREATS_FOUND','UNSUPPORTED','ACCESS_DENIED','FAILED'):
        if v:self.tag(v)
        with self.assertRaises(PermissionError):self.s.route(self.id,self.version)
    self.tag()
    with self.assertRaises(PermissionError):self.s.route(self.id,'old')
    self.s.key='wrong'
    with self.assertRaises(PermissionError):self.s.route(self.id,self.version)
 def test_misroute(self):
    self.work()
    with self.assertRaises(PermissionError):self.s.work('audio',self.r)
    with self.assertRaises(PermissionError):self.s.intake(b'not allowlisted','Medical Record',['Medical'],'self','A sample.')
    with self.assertRaises(ValueError):detect(b'\x00bad')
 def test_render(self):
    for sha,name in FIXTURES.items():
        if here:
            path=here/name if name.endswith('pdf') else here/'fictional'/name
            data=path.read_bytes()
        else:
            data=SAMPLES[name]
        self.assertEqual(digest(data),sha)
        kind=detect(data)
        draft,meta=process(kind,data,self.r)
        self.assertFalse(meta.get('pageUIDs'))
        self.assertIn('DRAFT',PdfReader(io.BytesIO(draft['copy.pdf'])).pages[0].extract_text())
        out,meta=process(kind,data,{**self.r,'draft':False,'id':'ABCDEF01'})
        pages=PdfReader(io.BytesIO(out['copy.pdf'])).pages
        for i,page in enumerate(pages):
            text=page.extract_text()
            self.assertIn(meta['pageUIDs'][i],text)
            self.assertIn('DO NOT SHARE OR REDISTRIBUTE',text)
        if kind=='video':self.assertEqual(bool(speech.extract(data)),name=='dialogue.mp4')
 def test_pagination(self):
    out,meta=process('text',b'Hello\n'*100,{**self.r,'draft':False})
    self.assertEqual(len(set(meta['pageUIDs'])),3)
    self.assertEqual(meta['pageUIDs'][0],page_uid(self.r,1))
    self.assertNotEqual(meta['pageUIDs'][0],page_uid({**self.r,'seq':1},1))
 def test_limits(self):
    for x in (0,-1,20_000_000_001,True,1.5,None):self.assertFalse(valid_size(x))
    for x in (1,19_999_999_999,20_000_000_000):self.assertTrue(valid_size(x))
 def test_silent(self):
    self.assertEqual(speech.turns({'results':{'speaker_labels':None,'items':[]}}),[])
