"""Offline activation checks, no email or model requests."""
from pathlib import Path
import sys,unittest,json,io
from unittest.mock import Mock,patch
import sonnet,sonnet_watch as watch,fictional_chat as chat
import boto3
from moto import mock_aws

@mock_aws
class Test(unittest.TestCase):
    def setUp(self):
        self.db=boto3.resource('dynamodb',region_name=watch.REGION).create_table(TableName='Synthetic',
            KeySchema=[dict(AttributeName='pk',KeyType='HASH')],AttributeDefinitions=[dict(AttributeName='pk',AttributeType='S')],BillingMode='PAY_PER_REQUEST')
        self.s=Mock()
        self.b=self.s.client.return_value
        self.b.get_inference_profile.return_value=dict(status='ACTIVE',inferenceProfileId=sonnet.PROFILE,models=[dict(modelArn=m) for m in sonnet.DESTINATIONS])
        self.b.get_model_invocation_logging_configuration.return_value={}
        self.b.get_service_quota.return_value={'Quota':{'Value':100000}}
        self.b.converse.return_value={'stopReason':'end_turn','output':{'message':{'content':[{'text':'Could I have a printed map, please?'}]}}}
        self.b.get_email_identity.return_value={'VerifiedForSendingStatus':True,'Tags':[{'Key':'ProjectGee','Value':'SoleDevMailbox'}]}
        def invoke(**kw):
            self.assertEqual(kw['FunctionName'],chat.ARN)
            result=chat.turn(self.s,self.db,json.loads(kw['Payload']),1000)
            return {'StatusCode':200,'Payload':io.BytesIO(json.dumps(result).encode())}
        self.b.invoke.side_effect=invoke
        env=patch.dict(watch.os.environ,OWNER='dev@example.invalid')
        env.start();self.addCleanup(env.stop)
    def test_chat(self):
        def call(topic,at):
            return chat.turn(self.s,self.db,dict(operation='chat',topic=topic),at)
        self.assertEqual(call('map',1000)['state'],'pending')
        self.b.converse.assert_not_called()
        self.assertEqual(watch.run(self.s,self.db),'verified')
        self.assertEqual(call('map',1001)['state'],'cooldown')
        for at,key in enumerate(chat.TOPICS,1):
            self.b.converse.return_value['output']['message']['content'][0]['text']='What a lovely '+chat.TOPICS[key][2]+'!'
            self.assertEqual(call(key,1000+at*61)['state'],'answered')
        self.assertEqual(self.b.converse.call_count,4)
        self.b.get_service_quota.return_value={'Quota':{'Value':0}}
        self.assertEqual(call('map',1400)['state'],'pending')
        self.assertEqual(self.b.converse.call_count,4)
    def test_no_caller_text(self):
        for event in ({'operation':'chat','topic':'map','text':'secret'},{'operation':'chat','topic':'unknown'},{'operation':'activate','topic':'book'}):
            self.assertRaises(ValueError,chat.turn,self.s,self.db,event,1000)
        self.b.converse.assert_not_called()
        for t in ['Map','<script>map</script>','Call me at 1234567 map','Read map.example','Unrelated text.']:
            self.assertRaises(ValueError,chat.checked,'map',t)
    def test_wrong_model(self):
        self.b.invoke.side_effect=None
        self.b.invoke.return_value={'StatusCode':200,'Payload':io.BytesIO(b'{"state":"answered","model":"other","topic":"map","reply":"A printed map."}')}
        self.assertRaises(ValueError,watch.run,self.s,self.db)
        self.b.disable_rule.assert_not_called()
    def test_pending(self):
        self.b.get_service_quota.return_value={'Quota':{'Value':0}}
        self.assertEqual(watch.run(self.s,self.db),'pending')
        self.b.converse.assert_not_called();self.b.send_email.assert_not_called()
    def test_success(self):
        for _ in range(2):self.assertEqual(watch.run(self.s,self.db),'verified')
        self.b.converse.assert_called_once()
        self.b.send_email.assert_called_once()
        self.b.disable_rule.assert_called_with(Name=watch.NAME)
        self.assertEqual(self.b.send_email.call_args.kwargs['Destination'],{'ToAddresses':['dev@example.invalid']})
        self.s.client.return_value.describe_stacks.return_value={'Stacks':[dict(StackStatus='CREATE_COMPLETE',
            Tags=[dict(Key='Environment',Value='DEV')],Outputs=[dict(OutputKey='SessionTable',OutputValue='project-g-identity-dev-Sessions-Test')])]}
        self.s.resource.return_value.Table.return_value=self.db
        self.assertTrue(sonnet.cloud_enabled(self.s,{'awsActivation':True}))
        self.assertFalse(sonnet.cloud_enabled(self.s,{}))
    def test_invalid(self):
        self.b.converse.return_value['output']['message']['content'][0]['text']='Unrelated reply.'
        self.assertRaises(ValueError,watch.run,self.s,self.db)
        self.assertEqual(watch.run(self.s,self.db),'cooldown')
        self.assertNotIn('state',self.db.get_item(Key=watch.KEY)['Item'])
        self.b.disable_rule.assert_not_called()
    def test_no_repeat_on_delivery_error(self):
        self.b.send_email.side_effect=RuntimeError()
        self.assertRaises(RuntimeError,watch.run,self.s,self.db)
        self.b.send_email.side_effect=None
        self.assertEqual(watch.run(self.s,self.db),'verified')
        self.b.converse.assert_called_once()
    def test_blocked(self):
        self.b.get_model_invocation_logging_configuration.return_value={'loggingConfig':{'textDataDeliveryEnabled':True}}
        for _ in range(2):self.assertRaises(ValueError,watch.run,self.s,self.db)
        self.b.send_email.assert_called_once()
        self.b.converse.assert_not_called()
        self.b.disable_rule.assert_not_called()
    def test_route(self):
        self.b.get_inference_profile.return_value['models'].pop()
        self.assertRaises(ValueError,watch.run,self.s,self.db)
        self.b.converse.assert_not_called()
