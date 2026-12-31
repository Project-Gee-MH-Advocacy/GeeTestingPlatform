"""Synthetic HTTP input and output for the session state machine."""
from urllib.parse import parse_qsl
from member_auth import Denied, expect

ROOTS = {"site.example.invalid"}


def response(status, body="", *cookies):
    return {"statusCode": status, "body": body, "cookies": list(cookies)}


def dispatch(event, auth):
    route = event["rawPath"]
    host = event["requestContext"]["domainName"]
    args = dict(parse_qsl(event["body"]))
    cookie = dict(pair.split("=", 1) for pair in event["cookies"])
    try:
        expect(host in ROOTS and event["headers"]["origin"] == "https://" + host)
        if route == "/session":
            return response(200, auth.check(cookie.get("member"))["role"])
        if route == "/logout":
            auth.logout(cookie.get("member"))
            return response(200)
        key = (event["requestContext"]["http"]["sourceIp"], auth.clock() // 60)
        auth.requests[key] = auth.requests.get(key, 0) + 1
        if auth.requests[key] > 12:
            return response(429)
        if route == "/challenge":
            session = auth.answer(cookie["step"], args["value"])["session"]
            return response(200, "ok", "step=", "member=" + session + "; HttpOnly; Secure; SameSite=Strict")
        role = "admin" if route == "/admin" else args.pop("role")
        expect((role == "admin") == (route == "/admin") and set(args) == {"username", "password"})
        handle = auth.begin(args["username"], args["password"], role)["handle"]
        return response(200, "challenge", "step=" + handle)
    except (KeyError, Denied):
        return response(403)
