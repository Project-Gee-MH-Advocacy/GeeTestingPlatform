"""Tiny isolated review desks with versioned synthetic records."""
from copy import deepcopy
from pipeline import FIXTURES, SAMPLES, allow, detect
from media import page_uid
from speech import turns


def configure():
    raise RuntimeError("A test must inject the storage fixture")


class Desk:
    def __init__(self, name):
        self.s, self.name = configure(), name
        self.jobs, self.history = {}, {}

    def intake(self, sha):
        data = SAMPLES[FIXTURES[sha]]
        row = self.s.intake(data, "Test", [], "test", "test")
        row.update(sha=sha, grants=[])
        self.jobs[row["id"]] = row
        return row["id"]

    def get(self, key):
        if key in self.jobs:
            return self.jobs[key]
        allow(key in self.history)
        return self.history[key][-1]

    def poll(self, job):
        row = self.get(job)
        status = row["status"]
        if status == "SCAN":
            tag = self.s.tags(row).get("GuardDutyMalwareScanStatus")
            if tag and tag != "NO_THREATS_FOUND":
                status = "QUARANTINED"
        return {"status": status, "output": self.output(row) if status == "REVIEW" else None}

    def output(self, row):
        speakers = []
        if b":voice:" in row["data"]:
            speakers = turns({"results": {"items": [
                {"label": label, "start": index, "end": index + 1, "text": "Example"}
                for index, label in enumerate(("a", "b"))
            ]}})
        return {"kind": detect(row["data"]), "turns": speakers, "pageUIDs": []}

    def decide(self, key, action):
        allow(self.get(key)["status"] == "REVIEW" and action in ("defer", "reject"))
        if action == "reject":
            self.jobs[key]["status"] = "REJECTED"

    def save(self, item, owner, job=None):
        allow(owner == "Admin" and "Medical Treatment Provider" not in item["roles"])
        if job:
            allow(self.get(job)["status"] == "REVIEW" and item["seq"] == 0)
            self.jobs[job]["status"] = "APPROVED"
            key = f"{len(self.history) + 1:08X}"
            self.history[key] = []
        else:
            key = item["id"]
            allow(item["seq"] == len(self.history[key]))
        row = dict(item, id=key, draft=False)
        row["pageUIDs"] = [page_uid(row, 1)]
        if "file" in row:
            row["timeline"] = "approved"
        else:
            row.pop("timeline", None)
        self.history[key].append(deepcopy(row))
        return row

    def index(self, role):
        return {key: records[-1]["seq"] for key, records in self.history.items()
                if "file" in records[-1] and role in records[-1]["roles"]}

    def inline(self, key, seq, role):
        current = self.get(key)
        if current["draft"]:
            allow(role == "admin" and current["status"] == "REVIEW")
        else:
            allow("file" in current and current["seq"] == seq and (role == "admin" or role in current["roles"]))
        return "synthetic-preview"

    def hydrate(self):
        return {"jobs": [k for k, r in self.jobs.items() if r["status"] in {"SCAN", "REVIEW"}],
                "records": [r for revisions in self.history.values() for r in revisions]}
