"""Offline checks for the DEV-only Bedrock path. No AWS account or credentials."""
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock, patch
import boto3
from botocore.stub import Stubber
from moto import mock_aws

import sonnet


class SonnetTests(unittest.TestCase):
    def setUp(self):
        self.session = Mock(profile_name='project-g-dev', region_name='ca-central-1')
        self.control, self.quotas, self.runtime = Mock(), Mock(), Mock()
        clients = {'bedrock':self.control, 'service-quotas':self.quotas,
                   'bedrock-runtime':self.runtime}
        self.session.client.side_effect = lambda name, config: clients[name]
        self.profile = dict(status='ACTIVE',inferenceProfileId=sonnet.PROFILE,
                            models=[dict(modelArn=x) for x in sonnet.DESTINATIONS])
        self.control.get_inference_profile.return_value = self.profile
        self.control.get_model_invocation_logging_configuration.return_value = {}
        self.quotas.get_service_quota.return_value = {'Quota':{'Value':100000}}
        self.config = json.loads(sonnet.CONFIG.read_text())
        self.config['enabled'] = True
        self.config['awsActivation'] = False  # manual switches tested independently
        config = patch.object(sonnet,'CONFIG')
        self.file = config.start()
        self.addCleanup(config.stop)
        self.table = Mock()

    def run_check(self, run=True):
        self.file.read_text.return_value = json.dumps(self.config)
        return sonnet.check(self.session,self.table,run)['state']

    def test_switch_and_quota(self):
        self.assertEqual(self.run_check(False),'ready')
        self.config['enabled'] = False
        self.assertEqual(self.run_check(),'disabled')
        self.config['enabled'] = True
        for quota in (0,99999):
            self.quotas.get_service_quota.return_value['Quota']['Value'] = quota
            self.assertEqual(self.run_check(),'pending')
        self.quotas.get_service_quota.assert_called_with(ServiceCode='bedrock',QuotaCode='L-94A31E46')
        self.runtime.converse.assert_not_called()
        self.table.put_item.assert_not_called()

    def test_boundaries(self):
        self.control.get_model_invocation_logging_configuration.return_value = {
            'loggingConfig':{'textDataDeliveryEnabled':True}}
        self.assertEqual(self.run_check(),'logging')
        self.profile['models'].append({'modelArn':'us-east-1'})
        self.assertEqual(self.run_check(),'routing')
        self.session.profile_name = 'project-g-prod'
        with self.assertRaises(ValueError): self.run_check()
        self.session.profile_name = 'project-g-dev'
        self.config['modelId'] = 'global.anthropic.claude-sonnet-5-5'
        with self.assertRaises(ValueError): self.run_check()
        self.runtime.converse.assert_not_called()

    def test_unexpected_text_withheld(self):
        self.runtime.converse.return_value = dict(stopReason='end_turn',
            output={'message':{'content':[{'text':'unexpected reply'}]}})
        self.assertEqual(self.run_check(),'invalid')

    @mock_aws
    def test_sdk_and_shared_reservation(self):
        self.table = boto3.resource('dynamodb',region_name=sonnet.REGION).create_table(
            TableName='SyntheticSessions',KeySchema=[dict(AttributeName='pk',KeyType='HASH')],
            AttributeDefinitions=[dict(AttributeName='pk',AttributeType='S')],BillingMode='PAY_PER_REQUEST')
        sdk = boto3.client('bedrock-runtime',region_name=sonnet.REGION)
        self.runtime.converse = sdk.converse
        with Stubber(sdk) as stub:
            stub.add_response('converse',dict(stopReason='end_turn',usage=dict(inputTokens=30,
                outputTokens=1,totalTokens=31),metrics={'latencyMs':50},
                output={'message':{'role':'assistant','content':[{'text':'4'}]}}),
                dict(modelId='ca.anthropic.claude-sonnet-5-5',inferenceConfig={'maxTokens':64},
                     messages=[{'role':'user','content':[{'text':
                         'Fictional test. A blue box contains four stars. Reply only with the digit for the number of stars.'}]}]))
            self.assertEqual(self.run_check(),'passed')
            self.assertEqual(self.run_check(),'cooldown')
            stub.assert_no_pending_responses()
