import logging
import os

import httpx

from app.tls import system_certs

logger = logging.getLogger("uvicorn.error")

TWILIO_SETTINGS = ("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER")


class SmsError(Exception):
    pass


def _console() -> bool:
    """For development: print messages in the server log instead of sending them."""
    return os.environ.get("SMS_TO_CONSOLE") == "1"


def is_configured() -> bool:
    return _console() or all(os.environ.get(name) for name in TWILIO_SETTINGS)


def send_sms(phone: str, message: str) -> None:
    if _console():
        logger.warning("SMS to %s: %s", phone, message)
        return

    sid, token, sender = (os.environ[name] for name in TWILIO_SETTINGS)
    try:
        httpx.post(
            f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json",
            auth=(sid, token),
            data={"To": phone, "From": sender, "Body": message},
            timeout=10,
            verify=system_certs,
        ).raise_for_status()
    except httpx.HTTPError as error:
        # The number and message are left out of the log.
        logger.error("Twilio did not accept a message: %s", type(error).__name__)
        raise SmsError from error
