"""Synthetic mailbox selection. The caller supplies an in-memory email client."""
import re


def send(session, alias, password):
    if not re.fullmatch(r"[a-z0-9_.+-]+@example\.invalid", alias) or alias.startswith("admin@"):
        raise ValueError("Expected a test account")
    if not re.fullmatch(r"Aa1![A-Za-z0-9_-]{32}", password):
        raise ValueError("Expected a generated test password")
    mail = session.client("sesv2")
    page, recipients = {}, []
    while True:
        result = mail.list_email_identities(**page)
        for entry in result["EmailIdentities"]:
            if entry["IdentityType"] != "EMAIL_ADDRESS":
                continue
            address = entry["IdentityName"]
            details = mail.get_email_identity(EmailIdentity=address)
            if {"Key": "ProjectGee", "Value": "SoleDevMailbox"} in details["Tags"]:
                recipients.append((address, details["VerifiedForSendingStatus"]))
        if not result.get("NextToken"):
            break
        page = {"NextToken": result["NextToken"]}
    if len(recipients) != 1 or not recipients[0][1]:
        raise ValueError("One verified mock recipient required")
    target = recipients[0][0]
    return mail.send_email(FromEmailAddress=target, Destination={"ToAddresses": [target]},
                           Content={"Simple": {"Body": {"Text": {"Data": password}}}})["MessageId"]
