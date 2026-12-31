"""Declarative model checks. Every client comes from the test's Mock object."""
import json
from pathlib import Path
from botocore.exceptions import ClientError

CONFIG = Path(__file__).with_name("model.json")
REGION = "ca-central-1"
PROFILE = "ca.anthropic.claude-sonnet-5-5"
DESTINATIONS = {"synthetic-central", "synthetic-west"}


def readiness(session):
    control = session.client("bedrock", config=None)
    profile = control.get_inference_profile()
    if profile["status"] != "ACTIVE" or {m["modelArn"] for m in profile["models"]} != DESTINATIONS:
        return "routing"
    quota = session.client("service-quotas", config=None).get_service_quota(
        ServiceCode="bedrock", QuotaCode="L-94A31E46")
    if quota["Quota"]["Value"] < 100000:
        return "pending"
    config = control.get_model_invocation_logging_configuration()
    if config.get("loggingConfig", {}).get("textDataDeliveryEnabled"):
        return "logging"
    return "ready"


def reserve(table, now):
    try:
        table.put_item(Item={"pk": "fixture-rate", "deadline": now + 61},
                       ConditionExpression="attribute_not_exists(pk) OR deadline <= :now",
                       ExpressionAttributeValues={":now": now})
        return True
    except ClientError as exc:
        if exc.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise
        return False


def check(session, table, run):
    cfg = json.loads(CONFIG.read_text())
    if (session.profile_name, session.region_name, cfg["modelId"]) != ("project-g-dev", REGION, PROFILE):
        raise ValueError("Invalid synthetic region, profile or model")
    state = readiness(session)
    if state == "ready" and not cfg["enabled"]:
        state = "disabled"
    if state == "ready" and run:
        if not reserve(table, 1000):
            return {"state": "cooldown"}
        request = "Fictional test. A blue box contains four stars. Reply only with the digit for the number of stars."
        result = session.client("bedrock-runtime", config=None).converse(
            modelId=PROFILE, inferenceConfig={"maxTokens": 64},
            messages=[{"role": "user", "content": [{"text": request}]}])
        valid = result["output"]["message"]["content"] == [{"text": "4"}] and result["stopReason"] == "end_turn"
        state = "passed" if valid else "invalid"
    return {"state": state}


def cloud_enabled(session, settings):
    if not settings.get("awsActivation"):
        return False
    stack = session.client("cloudformation").describe_stacks()["Stacks"][0]
    if {"Key": "Environment", "Value": "DEV"} not in stack["Tags"]:
        return False
    table = session.resource("dynamodb").Table(stack["Outputs"][0]["OutputValue"])
    return table.get_item(Key={"pk": "activation"}).get("Item", {}).get("state") == "verified"
