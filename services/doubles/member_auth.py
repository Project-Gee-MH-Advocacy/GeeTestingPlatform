"""In-process state machine for testing synthetic challenges, grants and timeouts."""
from itertools import count

ROLES = ("admin", "Friend or Family Member", "Medical Treatment Provider", "Retained Legal Counsel")


class Denied(Exception):
    pass


def expect(ok):
    if not ok:
        raise Denied()


class MemberAuth:
    def __init__(self, identity, table, pool, client, secret, clock):
        self.identity, self.table, self.clock = identity, table, clock
        self.challenges, self.sessions, self.requests = {}, {}, {}
        self.ids = count()

    def version(self, role):
        account = self.identity.admin_get_user()
        expect(account["Enabled"] and account["UserStatus"] == "CONFIRMED")
        sub = next(row["Value"] for row in account["UserAttributes"] if row["Name"] == "sub")
        grant = self.table.get_item(Key={"pk": "grant#" + sub}).get("Item")
        expect(grant and grant["active"] and grant["verified"] and grant["role"] == role)
        return grant["version"]

    def challenge(self, reply, role):
        step = reply.get("ChallengeName")
        expect(step in {"NEW_PASSWORD_REQUIRED", "MFA_SETUP", "SOFTWARE_TOKEN_MFA"})
        handle = "fixture-" + str(next(self.ids))
        self.challenges[handle] = (step, role, self.clock() + 180)
        result = {"handle": handle}
        if step == "MFA_SETUP":
            result["setupKey"] = self.identity.associate_software_token()["SecretCode"]
        return result

    def begin(self, name, password, role):
        expect(role in ROLES and name and password)
        return self.challenge(self.identity.admin_initiate_auth(), role)

    def answer(self, handle, value):
        item = self.challenges.pop(handle, None)
        expect(item and self.clock() < item[2])
        step, role, _ = item
        if step == "NEW_PASSWORD_REQUIRED":
            expect(len(value) >= 15)
            return self.challenge(self.identity.admin_respond_to_auth_challenge(), role)
        expect(value.isdigit() and len(value) == 6)
        if step == "MFA_SETUP":
            expect(self.identity.verify_software_token()["Status"] == "SUCCESS")
        reply = self.identity.admin_respond_to_auth_challenge()
        expect(reply.get("AuthenticationResult", {}).get("AccessToken"))
        token = "session-" + str(next(self.ids))
        self.sessions[token] = (role, self.version(role), self.clock(), self.clock())
        return {"session": token}

    def check(self, token, touch=False):
        expect(token in self.sessions)
        role, version, start, last = self.sessions[token]
        expect(self.clock() - start < 28800 and self.clock() - last < 900)
        expect(self.version(role) == version)
        if touch:
            self.sessions[token] = (role, version, start, self.clock())
        return {"role": role}

    def logout(self, token):
        self.sessions.pop(token, None)
