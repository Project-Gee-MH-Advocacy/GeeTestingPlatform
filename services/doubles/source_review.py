"""Content revision and age checks on artificial references."""
from datetime import date
from hashlib import sha256
import json

CHECKED = "2026-01-01"
MAX_AGE_DAYS = 90


def fingerprint(key, ref, facts):
    fields = [ref.get(k) for k in ("asset", "seq", "part", "url", "location", "excerpt", "directory")]
    fields.append(facts[key])
    if key == "hearing":
        fields.append(facts["panel"])
    return sha256(json.dumps(fields).encode()).hexdigest()


def inspect(refs, facts, expected, today):
    result = {}
    for name, value in expected.items():
        flags = []
        current = refs.get(name)
        if not current:
            flags.append("Missing reference")
        else:
            if fingerprint(name, current, facts) != value:
                flags.append("Source or answer changed")
            if any(other["part"] == current["part"] and other != current for other in refs.values()):
                flags.append("Conflicting copies")
        if not 0 <= (today - date.fromisoformat(CHECKED)).days <= MAX_AGE_DAYS:
            flags.append("Recheck due")
        result[name] = {"flags": flags}
    return result
