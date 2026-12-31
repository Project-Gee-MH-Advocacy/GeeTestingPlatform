"""Modeled activation with a fake notification sink."""
import json
import os
from fictional_chat import ARN
import sonnet

REGION = sonnet.REGION
KEY = {"pk": "activation"}
NAME = "fixture-watch"


def notify(client, db, outcome):
    field = "sent_" + outcome
    if db.get_item(Key=KEY).get("Item", {}).get(field):
        return
    owner = os.environ["OWNER"]
    client.send_email(Destination={"ToAddresses": [owner]})
    db.update_item(Key=KEY, UpdateExpression="SET " + field + " = :yes", ExpressionAttributeValues={":yes": True})


def run(session, db):
    client = session.client("events")
    if db.get_item(Key=KEY).get("Item", {}).get("state") != "verified":
        try:
            readiness = sonnet.readiness(session)
            if readiness == "pending":
                return readiness
            if readiness != "ready":
                raise ValueError("Invalid service settings")
            request = json.dumps({"operation": "activate", "topic": "map"})
            result = json.load(client.invoke(FunctionName=ARN, Payload=request)["Payload"])
            if result["state"] == "cooldown":
                return result["state"]
            if result["state"] != "answered" or result["model"] != sonnet.PROFILE:
                raise ValueError("Unexpected result")
            db.put_item(Item={**KEY, "state": "verified"})
        except ValueError:
            notify(client, db, "blocked")
            raise
    notify(client, db, "verified")
    client.disable_rule(Name=NAME)
    return "verified"
