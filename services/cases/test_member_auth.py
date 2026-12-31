import sys, unittest, boto3
from pathlib import Path
from unittest.mock import Mock
from moto import mock_aws
from member_auth import Denied, MemberAuth
import login_gateway

login_gateway.ROOTS = {"site.example.invalid"}

class AuthTests(unittest.TestCase):
    def setUp(self):
        aws=mock_aws();aws.start();self.addCleanup(aws.stop)
        self.table=boto3.resource('dynamodb',region_name='ca-central-1').create_table(
            TableName='FictionalSessions', BillingMode='PAY_PER_REQUEST',
            AttributeDefinitions=[dict(AttributeName='pk',AttributeType='S')],
            KeySchema=[dict(AttributeName='pk',KeyType='HASH')])
        self.idp=Mock()
        self.now=1000
        self.auth=MemberAuth(self.idp,self.table,'pool','client','synthetic',lambda:self.now)
        self.role='Friend or Family Member'
        self.grant=dict(pk='grant#123',active=True,verified=True,role=self.role,version=1)
        self.table.put_item(Item=self.grant)
        self.idp.admin_get_user.return_value=dict(Enabled=True,UserStatus='CONFIRMED',UserAttributes=[dict(Name='sub',Value='123')])
        self.idp.admin_initiate_auth.return_value=dict(ChallengeName='SOFTWARE_TOKEN_MFA',Session='internal')
        self.success=dict(AuthenticationResult=dict(AccessToken='synthetic'))
        self.idp.admin_respond_to_auth_challenge.return_value=self.success

    def begin(self):
        return self.auth.begin('alex','example',self.role)['handle']

    def login(self):
        return self.auth.answer(self.begin(),'123456')['session']

    def test_mfa_replay_logout(self):
        h=self.begin()
        token=self.auth.answer(h,'123456')['session']
        self.assertRaises(Denied,self.auth.answer,h,'123456')
        self.assertEqual(self.auth.check(token,True)['role'],self.role)
        self.auth.logout(token)
        self.assertRaises(Denied,self.auth.check,token)

    def test_setup(self):
        self.idp.admin_initiate_auth.return_value=dict(ChallengeName='NEW_PASSWORD_REQUIRED',Session='tmp')
        self.idp.admin_respond_to_auth_challenge.side_effect=[dict(ChallengeName='MFA_SETUP',Session='enroll'),self.success]
        self.idp.associate_software_token.return_value=dict(Session='associate',SecretCode='sample')
        self.idp.verify_software_token.return_value=dict(Status='SUCCESS',Session='verified')
        self.assertRaises(Denied,self.auth.answer,self.begin(),'short')
        step=self.auth.answer(self.begin(),'Synthetic passphrase 123!')
        self.assertEqual(step['setupKey'],'sample')
        self.assertIn('session',self.auth.answer(step['handle'],'123456'))

    def test_denials(self):
        for changes in [dict(active=False),dict(verified=False),dict(role='admin')]:
            self.table.put_item(Item={**self.grant,**changes})
            self.assertRaises(Denied,self.login)
        self.table.delete_item(Key={'pk':'grant#123'})
        self.assertRaises(Denied,self.login)
        self.idp.admin_initiate_auth.return_value=self.success
        self.assertRaises(Denied,self.begin)

    def test_revocation(self):
        token=self.login()
        self.table.put_item(Item={**self.grant,'version':2})
        self.assertRaises(Denied,self.auth.check,token)
        token=self.login()
        self.idp.admin_get_user.return_value['Enabled']=False
        self.assertRaises(Denied,self.auth.check,token)

    def test_expiry(self):
        h=self.begin();self.now+=181
        self.assertRaises(Denied,self.auth.answer,h,'123456')
        token=self.login();self.now+=901
        self.assertRaises(Denied,self.auth.check,token)
        token=self.login();self.now+=28801
        self.assertRaises(Denied,self.auth.check,token)

    def request(self,path,fields,cookies=None,origin='https://site.example.invalid'):
        from login_gateway import dispatch
        from urllib.parse import urlencode
        return dispatch(dict(rawPath=path,headers={'origin':origin,'content-type':'application/x-www-form-urlencoded'},
            requestContext=dict(domainName='site.example.invalid',http=dict(method='POST',sourceIp='192.0.2.1')),
            body=urlencode(fields),cookies=cookies or []),self.auth)

    def test_http_roles(self):
        from member_auth import ROLES
        for role in ROLES:
            self.table.put_item(Item={**self.grant,'role':role})
            creds=dict(username='alex',password='example')
            if role!='admin':creds['role']=role
            step=self.request('/admin' if role=='admin' else '/sign-in',creds)
            self.assertEqual(step['statusCode'],200)
            self.assertNotIn('handle',step['body'])
            token=step['cookies'][0].split(';')[0]
            result=self.request('/challenge',{'value':'123456'},[token])
            self.assertEqual(result['statusCode'],200)
            self.assertNotIn('synthetic',result['body'])
            cookie=result['cookies'][1]
            self.assertIn('HttpOnly; Secure; SameSite=Strict',cookie)
            cookies=[cookie.split(';')[0]]
            self.assertIn(role,self.request('/session',{},cookies)['body'])
            self.assertEqual(self.request('/logout',{},cookies)['statusCode'],200)
            self.assertEqual(self.request('/session',{},cookies)['statusCode'],403)

    def test_cross_origin_and_role(self):
        creds=dict(username='alex',password='example',role='admin')
        for path in ['/sign-in','/admin']:
            self.assertEqual(self.request(path,creds)['statusCode'],403)
        for bad in ['null','https://example.invalid','http://site.example.invalid']:
            self.assertEqual(self.request('/admin',dict(username='alex',password='example'),origin=bad)['statusCode'],403)
        self.idp.admin_initiate_auth.assert_not_called()

    def test_rate_limit(self):
        for i in range(12): self.assertEqual(self.request('/sign-in',{})['statusCode'],403)
        self.assertEqual(self.request('/sign-in',{})['statusCode'],429)
        self.now+=61
        self.assertEqual(self.request('/sign-in',{})['statusCode'],403)
