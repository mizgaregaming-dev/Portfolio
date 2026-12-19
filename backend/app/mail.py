import logging
import smtplib
from email.message import EmailMessage

from . import config

log = logging.getLogger("portfolio.mail")


def one_line(text: str) -> str:
    """Header values may never contain line breaks (that is how header injection works)."""
    return " ".join(str(text).replace("\r", " ").replace("\n", " ").split())


def send_contact(name: str, email: str, subject: str, body: str) -> bool:
    """Returns True if the email went out. Never raises: the message is already saved."""
    if not (config.SMTP_USER and config.SMTP_PASS and config.MAIL_TO):
        return False
    msg = EmailMessage()
    msg["Subject"] = "[Portfolio] " + one_line(subject)[:150]
    msg["From"] = config.SMTP_USER
    msg["To"] = config.MAIL_TO
    msg["Reply-To"] = one_line(email)
    msg.set_content(f"From: {one_line(name)} <{one_line(email)}>\n\n{body}")
    try:
        with smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT, timeout=15) as s:
            s.starttls()
            s.login(config.SMTP_USER, config.SMTP_PASS)
            s.send_message(msg)
        return True
    except Exception:
        log.exception("Could not send contact email")
        return False
