import sys,unittest,secrets
from pathlib import Path
from unittest.mock import Mock
from invitations import send
class Mail(unittest.TestCase):
    def setUp(self):
        self.session=Mock()
        self.ses=self.session.client.return_value
        self.mail='mailbox@example.invalid'
        self.pw='Aa1!'+secrets.token_urlsafe(24)
        self.alias='member@example.invalid'
        self.ses.list_email_identities.return_value=dict(EmailIdentities=[dict(IdentityType='EMAIL_ADDRESS',IdentityName=self.mail)])
        self.identity=dict(Tags=[dict(Key='ProjectGee',Value='SoleDevMailbox')],VerifiedForSendingStatus=True)
        self.ses.get_email_identity.return_value=self.identity
        self.ses.send_email.return_value={'MessageId':'test'}
    def test_routing(self):
        self.assertEqual(send(self.session,self.alias,self.pw),'test')
        data=self.ses.send_email.call_args.kwargs
        self.assertEqual(data['Destination'],dict(ToAddresses=[self.mail]))
        self.assertEqual(data['FromEmailAddress'],self.mail)
        self.assertIn(self.pw,data['Content']['Simple']['Body']['Text']['Data'])
    def test_block(self):
        for alias in ['member@elsewhere.example','admin@example.invalid','a@example.invalid\nb@example.invalid']:
            with self.assertRaises(ValueError):send(self.session,alias,self.pw)
        for field,value in [('VerifiedForSendingStatus',False),('Tags',[])]:
            self.ses.get_email_identity.return_value={**self.identity,field:value}
            with self.assertRaises(ValueError):send(self.session,self.alias,self.pw)
        self.ses.get_email_identity.return_value=self.identity
        page=self.ses.list_email_identities.return_value
        self.ses.list_email_identities.side_effect=[dict(page,NextToken='more'),page]
        with self.assertRaises(ValueError):send(self.session,self.alias,self.pw)
        self.ses.send_email.assert_not_called()
