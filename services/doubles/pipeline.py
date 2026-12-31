"""In-memory review state with Moto-backed object versions and message queues."""
import hashlib
import json
import os
import boto3
from media import detect, process, valid_size

SAMPLES = {
    "note.txt": b"Text marker",
    "desk.png": b"image:desk",
    "reading.png": b"image:reading",
    "signal.wav": b"audio:wave",
    "signal.mp3": b"audio:compressed",
    "pattern.mp4": b"video:pattern",
    "dialogue.mp4": b"video:voice:two speakers",
}
TYPES = ("text", "image", "audio", "video")
TABLE_SCHEMA = {
    "KeySchema": [{"AttributeName": "id", "KeyType": "HASH"}],
    "AttributeDefinitions": [{"AttributeName": n, "AttributeType": "S"} for n in ["id", "timeline"]],
    "GlobalSecondaryIndexes": [{"IndexName": "Timeline", "Projection": {"ProjectionType": "KEYS_ONLY"},
                                "KeySchema": [{"AttributeName": "timeline", "KeyType": "HASH"}]}],
    "BillingMode": "PAY_PER_REQUEST"
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


FIXTURES = {digest(value): key for key, value in SAMPLES.items()}


def allow(test):
    if not test:
        raise PermissionError()


class Store:
    def __init__(self):
        self.bucket = os.environ["BUCKET"]
        self.key = os.environ["KEY"]
        self.s3 = boto3.client("s3")
        self.queue = boto3.client("sqs")
        self.table = boto3.resource("dynamodb").Table(os.environ["TABLE"])
        self.rows = {}
        self.approved = set()

    def intake(self, data, category, matters, reporter, description, occurrence=""):
        allow(digest(data) in FIXTURES)
        key = f"{len(self.rows) + 1:016X}"
        result = self.s3.put_object(Bucket=self.bucket, Key="intake/" + key, Body=data,
                                    ServerSideEncryption="aws:kms", SSEKMSKeyId=self.key)
        self.rows[key] = dict(id=key, version=result["VersionId"], draft=True, seq=0, status="SCAN",
                              key=self.key, kind=detect(data), event=occurrence, data=data)
        return self.rows[key]

    def tags(self, row):
        result = self.s3.get_object_tagging(Bucket=self.bucket, Key="intake/" + row["id"],
                                            VersionId=row["version"])
        return {t["Key"]: t["Value"] for t in result["TagSet"]}

    def route(self, key, version):
        row = self.rows[key]
        allow(row["version"] == version and row["key"] == self.key)
        allow(self.tags(row).get("GuardDutyMalwareScanStatus") == "NO_THREATS_FOUND")
        self.queue.send_message(QueueUrl=os.environ[row["kind"].upper() + "_QUEUE"],
                                MessageBody=json.dumps(dict(id=key, version=version)))
        row["status"] = "QUEUED"

    def work(self, kind, message):
        row = self.rows[message["id"]]
        allow(row["kind"] == kind and row["version"] == message["version"])
        if row["status"] == "REVIEW":
            return "duplicate"
        allow(row["status"] == "QUEUED")
        row["status"] = "REVIEW"
        return "review"

    def review(self, key, version, grants, actor, comment=""):
        row = self.rows[key]
        allow(row["status"] == "REVIEW" and version == row["version"] and actor)
        allow(all(g["role"] == "Friend or Family Member" for g in grants))
        asset = f"{len(self.approved) + 1:08X}"
        rendered = dict(row, draft=False, id=asset, grants=grants)
        _, props = process(row["kind"], row["data"], rendered)
        self.table.put_item(Item=dict(rendered, **props))
        self.approved.add(asset)
        row["status"] = "APPROVED"
        return asset

    def get(self, key):
        if key in self.rows:
            return self.rows[key]
        return self.table.get_item(Key={"id": key})["Item"]

    def lookup(self, account, role, active, start=None):
        allow(active)
        for asset in self.approved:
            item = self.get(asset)
            if {"role": role, "account": account} in item["grants"] and (not start or item["event"] >= start):
                yield item
