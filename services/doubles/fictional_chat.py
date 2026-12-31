"""Fixture topics and mocked turn transitions."""
import re
import sonnet

ARN = "fixture"
TOPICS = {key: ("", "", word) for key, word in (("map", "map"), ("quiet", "quiet"), ("book", "sea"))}


def checked(topic, text):
    if not (re.fullmatch(r"[a-zA-Z ,.!?']{10,350}", text) and
            TOPICS[topic][2] in re.findall(r"[a-z]+", text.lower()) and
            not re.search(r"[a-z]\.[a-z]", text.lower())):
        raise ValueError("Invalid test response")
    return text


def turn(session, table, event, now):
    if set(event) != {"operation", "topic"}:
        raise ValueError("No additional input allowed")
    operation, topic = event["operation"], event["topic"]
    if topic not in TOPICS or not (operation == "chat" or (operation, topic) == ("activate", "map")):
        raise ValueError("Unknown command")
    ready = sonnet.readiness(session)
    if ready != "ready":
        return {"state": ready}
    if operation == "chat" and table.get_item(Key={"pk": "activation"}).get("Item", {}).get("state") != "verified":
        return {"state": "pending"}
    if not sonnet.reserve(table, now):
        return {"state": "cooldown"}
    envelope = session.client("bedrock-runtime").converse()
    text = envelope["output"]["message"]["content"][0]["text"]
    return {"state": "answered", "reply": checked(topic, text), "model": sonnet.PROFILE, "topic": topic}
